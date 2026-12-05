import type { Db } from "../db/types.ts";
import { createAuditLogsRepository } from "../repository/auditLogs.ts";
import { createLicensesRepository } from "../repository/licenses.ts";
import { createProjectsRepository } from "../repository/projects.ts";
import type { LicenseRow, ProjectRow } from "../repository/types.ts";

export const BACKUP_VERSION = 1;

export interface BackupFile {
  version: number;
  exportedAt: number;
  projects: ProjectRow[];
  licenses: LicenseRow[];
}

export interface BackupActor {
  userId: string;
  ip: string | null;
}

export type ImportFailure = "invalid_backup" | "unsupported_version" | "slug_conflict";

export type ImportResult =
  | { ok: true; projects: number; licenses: number }
  | { ok: false; reason: ImportFailure; detail?: string };

export interface ParsedBackup {
  version: number;
  projects: ProjectRow[];
  licenses: LicenseRow[];
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isText(value: unknown): value is string {
  return typeof value === "string";
}

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isCountOrNull(value: unknown): value is number | null {
  return value === null || isCount(value);
}

function isTextOrNull(value: unknown): value is string | null {
  return value === null || isText(value);
}

function asProjectRow(value: unknown): ProjectRow | null {
  if (!isObject(value)) return null;
  if (!isText(value.id) || !isText(value.slug) || !isText(value.name)) return null;
  if (!isText(value.features_json)) return null;
  if (value.status !== "active" && value.status !== "archived") return null;
  if (!isCount(value.created_at) || !isCount(value.updated_at)) return null;
  if (!isTextOrNull(value.description)) return null;

  return {
    id: value.id,
    slug: value.slug,
    name: value.name,
    description: value.description,
    features_json: value.features_json,
    status: value.status,
    created_at: value.created_at,
    updated_at: value.updated_at
  };
}

function asLicenseRow(value: unknown): LicenseRow | null {
  if (!isObject(value)) return null;
  if (!isText(value.id) || !isText(value.project_id) || !isText(value.machine_id)) return null;
  if (!isText(value.customer_json) || !isText(value.features_json)) return null;
  if (!isCountOrNull(value.max_users) || !isCountOrNull(value.max_devices)) return null;
  if (!isCount(value.issued_at) || !isCountOrNull(value.expires_at)) return null;
  if (!isText(value.key_id) || !isText(value.signature) || !isText(value.content)) return null;
  if (value.status !== "active" && value.status !== "revoked") return null;
  if (!isCountOrNull(value.revoked_at) || !isTextOrNull(value.revoked_reason)) return null;
  if (!isCount(value.created_at)) return null;

  return {
    id: value.id,
    project_id: value.project_id,
    machine_id: value.machine_id,
    customer_json: value.customer_json,
    features_json: value.features_json,
    max_users: value.max_users,
    max_devices: value.max_devices,
    issued_at: value.issued_at,
    expires_at: value.expires_at,
    key_id: value.key_id,
    signature: value.signature,
    content: value.content,
    status: value.status,
    revoked_at: value.revoked_at,
    revoked_reason: value.revoked_reason,
    created_at: value.created_at
  };
}

// 备份文件是人手传进来的，逐字段验完才落库，缺一个字段就整份拒绝
export function parseBackupFile(input: unknown): ParsedBackup | null {
  if (!isObject(input) || !isCount(input.version)) return null;
  if (!Array.isArray(input.projects) || !Array.isArray(input.licenses)) return null;

  const projects: ProjectRow[] = [];
  for (const item of input.projects) {
    const row = asProjectRow(item);
    if (!row) return null;
    projects.push(row);
  }

  const licenses: LicenseRow[] = [];
  for (const item of input.licenses) {
    const row = asLicenseRow(item);
    if (!row) return null;
    licenses.push(row);
  }

  return { version: input.version, projects, licenses };
}

export function createBackupUsecases(db: Db, options: { now?: () => number } = {}) {
  const projects = createProjectsRepository(db);
  const licenses = createLicensesRepository(db);
  const audits = createAuditLogsRepository(db);
  const now = options.now ?? (() => Date.now());

  return {
    async exportAll(): Promise<BackupFile> {
      return {
        version: BACKUP_VERSION,
        exportedAt: now(),
        projects: await projects.list(),
        licenses: await licenses.listAll()
      };
    },

    async importAll(input: unknown, actor: BackupActor): Promise<ImportResult> {
      const parsed = parseBackupFile(input);
      if (!parsed) return { ok: false, reason: "invalid_backup" };
      if (parsed.version !== BACKUP_VERSION) return { ok: false, reason: "unsupported_version" };

      // 项目先落，授权挂在项目下面，顺序反了外键会挡
      let projectCount = 0;
      for (const row of parsed.projects) {
        const existing = await projects.findById(row.id);

        if (existing) {
          await projects.update(row);
        } else {
          // id 是新的但 slug 被别的项目占着，直接报出是哪个标识，不做静默改名
          const bySlug = await projects.findBySlug(row.slug);
          if (bySlug) return { ok: false, reason: "slug_conflict", detail: row.slug };
          await projects.insert(row);
        }

        projectCount += 1;
      }

      let licenseCount = 0;
      for (const row of parsed.licenses) {
        if (await licenses.exists(row.id)) {
          await licenses.update(row);
        } else {
          await licenses.insert(row);
        }

        licenseCount += 1;
      }

      await audits.record({
        userId: actor.userId,
        action: "backup.import",
        target: `v${parsed.version}`,
        detail: JSON.stringify({ projects: projectCount, licenses: licenseCount }),
        ip: actor.ip,
        at: now()
      });

      return { ok: true, projects: projectCount, licenses: licenseCount };
    }
  };
}

export type BackupUsecases = ReturnType<typeof createBackupUsecases>;
