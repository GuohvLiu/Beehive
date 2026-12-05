import type { Db } from "../db/types.ts";
import { buildLicenseFile, serializeLicense } from "../license/build.ts";
import { deriveKeyId, importPrivateKey, importPublicKey, verifyPayload } from "../license/sign.ts";
import type { LicenseCustomer, LicensePayload } from "../license/types.ts";
import { createAuditLogsRepository } from "../repository/auditLogs.ts";
import { createLicensesRepository } from "../repository/licenses.ts";
import { createProjectsRepository } from "../repository/projects.ts";
import type { LicenseListRow, LicenseRow, LicenseStatus } from "../repository/types.ts";
import { normalizeFeatures, parseFeatures } from "./projects.ts";

export const LICENSE_LIMITS = {
  machineId: 128,
  customerName: 60,
  customerContact: 60,
  customerNote: 200,
  revokeReason: 200,
  // 数量不填即不限，填了必须落在这个区间
  quantity: 100000
} as const;

export interface PublicLicense {
  id: string;
  projectId: string;
  projectSlug: string;
  projectName: string;
  machineId: string;
  customer: LicenseCustomer;
  features: string[];
  maxUsers: number | null;
  maxDevices: number | null;
  issuedAt: number;
  expiresAt: number | null;
  status: LicenseStatus;
  revokedAt: number | null;
  revokedReason: string | null;
  keyId: string;
  createdAt: number;
}

export interface LicenseActor {
  userId: string;
  ip: string | null;
}

export interface IssueLicenseInput {
  projectId: string;
  machineId: string;
  customer?: LicenseCustomer;
  features?: string[];
  maxUsers?: number | null;
  maxDevices?: number | null;
  expiresAt?: number | null;
}

export interface LicenseListFilter {
  status?: LicenseStatus;
  projectId?: string;
  keyword?: string;
}

export type LicenseFailure =
  | "project_not_found"
  | "project_archived"
  | "invalid_machine"
  | "invalid_customer"
  | "invalid_feature"
  | "invalid_max_users"
  | "invalid_max_devices"
  | "invalid_expires_at"
  | "key_mismatch"
  | "not_found"
  | "already_revoked"
  | "invalid_reason";

export type IssueLicenseResult =
  { ok: true; license: PublicLicense; content: string } | { ok: false; reason: LicenseFailure };

export type RevokeLicenseResult = { ok: true; license: PublicLicense } | { ok: false; reason: LicenseFailure };

export interface LicenseKeyPair {
  privateKeyPem: string;
  publicKeyPem: string;
}

function readObject<T extends object>(raw: string, fallback: T): T {
  try {
    const value: unknown = JSON.parse(raw);
    return value && typeof value === "object" && !Array.isArray(value) ? (value as T) : fallback;
  } catch {
    return fallback;
  }
}

function toPublicLicense(row: LicenseRow, project: { slug: string; name: string }): PublicLicense {
  return {
    id: row.id,
    projectId: row.project_id,
    projectSlug: project.slug,
    projectName: project.name,
    machineId: row.machine_id,
    customer: readObject<LicenseCustomer>(row.customer_json, {}),
    features: parseFeatures(row.features_json),
    maxUsers: row.max_users,
    maxDevices: row.max_devices,
    issuedAt: row.issued_at,
    expiresAt: row.expires_at,
    status: row.status,
    revokedAt: row.revoked_at,
    revokedReason: row.revoked_reason,
    keyId: row.key_id,
    createdAt: row.created_at
  };
}

function fromListRow(row: LicenseListRow): PublicLicense {
  return toPublicLicense(row, { slug: row.project_slug, name: row.project_name });
}

// 客户三项都可省，省了就按空串处理；超长才算格式错
function normalizeCustomer(input: LicenseCustomer | undefined): LicenseCustomer | "invalid_customer" {
  if (!input) return {};

  const pick = (value: string | undefined, max: number): string | null => {
    const text = (value ?? "").trim();
    return text.length > max ? null : text;
  };

  const name = pick(input.name, LICENSE_LIMITS.customerName);
  const contact = pick(input.contact, LICENSE_LIMITS.customerContact);
  const note = pick(input.note, LICENSE_LIMITS.customerNote);
  if (name === null || contact === null || note === null) return "invalid_customer";

  const customer: LicenseCustomer = {};
  if (name) customer.name = name;
  if (contact) customer.contact = contact;
  if (note) customer.note = note;
  return customer;
}

function normalizeQuantity(value: number | null | undefined): number | null | "invalid_quantity" {
  if (value === null || value === undefined) return null;
  if (!Number.isInteger(value) || value < 1 || value > LICENSE_LIMITS.quantity) return "invalid_quantity";
  return value;
}

export function createLicenseUsecases(db: Db, keyPair: LicenseKeyPair, options: { now?: () => number } = {}) {
  const projects = createProjectsRepository(db);
  const licenses = createLicensesRepository(db);
  const audits = createAuditLogsRepository(db);
  const now = options.now ?? (() => Date.now());

  // 密钥只导入一次，同一实例再签发时直接复用
  let keys: Promise<{ privateKey: CryptoKey; publicKey: CryptoKey; keyId: string }> | null = null;

  const loadKeys = () => {
    keys ??= (async () => ({
      privateKey: await importPrivateKey(keyPair.privateKeyPem),
      publicKey: await importPublicKey(keyPair.publicKeyPem),
      keyId: await deriveKeyId(keyPair.publicKeyPem)
    }))();
    return keys;
  };

  return {
    async list(filter: LicenseListFilter = {}): Promise<PublicLicense[]> {
      const rows = await licenses.list({
        status: filter.status,
        projectId: filter.projectId,
        keyword: filter.keyword?.trim() || undefined
      });
      return rows.map(fromListRow);
    },

    // 下载用的原文：签完存进去的 content 原样吐回，不重新拼
    async content(id: string): Promise<{ license: PublicLicense; content: string } | null> {
      const row = await licenses.findDetailById(id);
      if (!row) return null;
      return { license: fromListRow(row), content: row.content };
    },

    async issue(input: IssueLicenseInput, actor: LicenseActor): Promise<IssueLicenseResult> {
      const project = await projects.findById(input.projectId);
      if (!project) return { ok: false, reason: "project_not_found" };
      if (project.status !== "active") return { ok: false, reason: "project_archived" };

      const machineId = input.machineId.trim();
      if (machineId.length > LICENSE_LIMITS.machineId) return { ok: false, reason: "invalid_machine" };

      const customer = normalizeCustomer(input.customer);
      if (customer === "invalid_customer") return { ok: false, reason: "invalid_customer" };

      const features = normalizeFeatures(input.features);
      if (features === "invalid_feature") return { ok: false, reason: "invalid_feature" };

      // 项目配了功能清单就只能发清单内的；没配则不限制
      const allowed = parseFeatures(project.features_json);
      if (allowed.length > 0 && features.some((item) => !allowed.includes(item))) {
        return { ok: false, reason: "invalid_feature" };
      }

      const maxUsers = normalizeQuantity(input.maxUsers);
      if (maxUsers === "invalid_quantity") return { ok: false, reason: "invalid_max_users" };

      const maxDevices = normalizeQuantity(input.maxDevices);
      if (maxDevices === "invalid_quantity") return { ok: false, reason: "invalid_max_devices" };

      const at = now();
      const expiresAt = input.expiresAt ?? null;
      if (expiresAt !== null && (!Number.isInteger(expiresAt) || expiresAt <= at)) {
        return { ok: false, reason: "invalid_expires_at" };
      }

      const id = crypto.randomUUID();
      const payload: LicensePayload = {
        id,
        project: project.slug,
        machineId,
        customer,
        features,
        maxUsers,
        maxDevices,
        issuedAt: at,
        expiresAt
      };

      const { privateKey, publicKey, keyId } = await loadKeys();
      const file = await buildLicenseFile({ keyId, payload, privateKey });
      const content = serializeLicense(file);

      // 签完先自己验一遍：公私钥配错宁可当场报错，也不要把废证发出去
      if (!(await verifyPayload(publicKey, file.payload, file.signature))) {
        return { ok: false, reason: "key_mismatch" };
      }

      const row: LicenseRow = {
        id,
        project_id: project.id,
        machine_id: machineId,
        customer_json: JSON.stringify(customer),
        features_json: JSON.stringify(features),
        max_users: maxUsers,
        max_devices: maxDevices,
        issued_at: at,
        expires_at: expiresAt,
        key_id: keyId,
        signature: file.signature,
        content,
        status: "active",
        revoked_at: null,
        revoked_reason: null,
        created_at: at
      };

      await licenses.insert(row);
      await audits.record({
        userId: actor.userId,
        action: "license.issue",
        target: project.slug,
        detail: JSON.stringify({ licenseId: id, machineId }),
        ip: actor.ip,
        at
      });

      return { ok: true, license: toPublicLicense(row, { slug: project.slug, name: project.name }), content };
    },

    // 吊销只改平台侧状态，.lic 文件本身不动，所以已发出去的文件照样能验签通过
    async revoke(id: string, reason: string | undefined, actor: LicenseActor): Promise<RevokeLicenseResult> {
      const row = await licenses.findDetailById(id);
      if (!row) return { ok: false, reason: "not_found" };
      if (row.status === "revoked") return { ok: false, reason: "already_revoked" };

      const note = (reason ?? "").trim();
      if (note.length > LICENSE_LIMITS.revokeReason) return { ok: false, reason: "invalid_reason" };

      const at = now();
      const revokedReason = note || null;
      await licenses.setStatus(id, "revoked", at, revokedReason);
      await audits.record({
        userId: actor.userId,
        action: "license.revoke",
        target: row.project_slug,
        detail: JSON.stringify({ licenseId: id, reason: revokedReason }),
        ip: actor.ip,
        at
      });

      const next: LicenseListRow = { ...row, status: "revoked", revoked_at: at, revoked_reason: revokedReason };
      return { ok: true, license: fromListRow(next) };
    }
  };
}

export type LicenseUsecases = ReturnType<typeof createLicenseUsecases>;
