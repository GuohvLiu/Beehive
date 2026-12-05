import type { Db } from "../db/types.ts";
import type { ProjectRow } from "../repository/types.ts";
import { createAuditLogsRepository } from "../repository/auditLogs.ts";
import { createLicensesRepository } from "../repository/licenses.ts";
import { createProjectsRepository } from "../repository/projects.ts";

export const PROJECT_LIMITS = {
  name: 40,
  slug: 40,
  description: 200,
  features: 12,
  featureLength: 32
} as const;

// 小写字母、数字与连字符，首尾必须是字母或数字，2 到 40 位
const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,38})[a-z0-9]$/;

export interface PublicProject {
  id: string;
  slug: string;
  name: string;
  description: string;
  features: string[];
  status: ProjectRow["status"];
  createdAt: number;
  updatedAt: number;
}

export interface ProjectActor {
  userId: string;
  ip: string | null;
}

export interface CreateProjectInput {
  name: string;
  slug: string;
  description?: string;
  features?: string[];
}

export interface UpdateProjectInput {
  name?: string;
  description?: string;
  features?: string[];
}

export type ProjectFailure =
  | "invalid_name"
  | "invalid_slug"
  | "invalid_description"
  | "invalid_feature"
  | "duplicate_slug"
  | "not_found"
  | "has_licenses";

export type CreateProjectResult = { ok: true; project: PublicProject } | { ok: false; reason: ProjectFailure };

export type UpdateProjectResult = { ok: true; project: PublicProject } | { ok: false; reason: ProjectFailure };

export type RemoveProjectResult = { ok: true } | { ok: false; reason: ProjectFailure };

export function parseFeatures(raw: string): string[] {
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
  } catch {
    // 库里存了坏 JSON 也不能让列表整体挂掉
    return [];
  }
}

function toPublicProject(row: ProjectRow): PublicProject {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description ?? "",
    features: parseFeatures(row.features_json),
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export function normalizeFeatures(input: string[] | undefined): string[] | "invalid_feature" {
  if (!input || input.length === 0) return [];
  if (input.length > PROJECT_LIMITS.features) return "invalid_feature";

  const kept: string[] = [];
  for (const item of input) {
    const value = item.trim();
    if (!value || value.length > PROJECT_LIMITS.featureLength) return "invalid_feature";
    if (!kept.includes(value)) kept.push(value);
  }
  return kept;
}

export function createProjectUsecases(db: Db, options: { now?: () => number } = {}) {
  const projects = createProjectsRepository(db);
  const licenses = createLicensesRepository(db);
  const audits = createAuditLogsRepository(db);
  const now = options.now ?? (() => Date.now());

  return {
    async list(): Promise<PublicProject[]> {
      const rows = await projects.list();
      return rows.map(toPublicProject);
    },

    async create(input: CreateProjectInput, actor: ProjectActor): Promise<CreateProjectResult> {
      const name = input.name.trim();
      if (!name || name.length > PROJECT_LIMITS.name) return { ok: false, reason: "invalid_name" };

      const slug = input.slug.trim().toLowerCase();
      if (slug.length > PROJECT_LIMITS.slug || !SLUG_PATTERN.test(slug)) {
        return { ok: false, reason: "invalid_slug" };
      }

      const description = (input.description ?? "").trim();
      if (description.length > PROJECT_LIMITS.description) {
        return { ok: false, reason: "invalid_description" };
      }

      const features = normalizeFeatures(input.features);
      if (features === "invalid_feature") return { ok: false, reason: "invalid_feature" };

      // slug 是唯一键，先查后写；并发撞车由唯一索引兜底，写库异常沿调用链上抛
      if (await projects.findBySlug(slug)) return { ok: false, reason: "duplicate_slug" };

      const at = now();
      const row: ProjectRow = {
        id: crypto.randomUUID(),
        slug,
        name,
        description,
        features_json: JSON.stringify(features),
        status: "active",
        created_at: at,
        updated_at: at
      };

      await projects.insert(row);
      await audits.record({
        userId: actor.userId,
        action: "project.create",
        target: slug,
        detail: JSON.stringify({ name }),
        ip: actor.ip,
        at
      });

      return { ok: true, project: toPublicProject(row) };
    },

    // 只更新传进来的字段，没传的保持原值；slug 不动
    async update(id: string, input: UpdateProjectInput, actor: ProjectActor): Promise<UpdateProjectResult> {
      const row = await projects.findById(id);
      if (!row) return { ok: false, reason: "not_found" };

      let name = row.name;
      if (input.name !== undefined) {
        const value = input.name.trim();
        if (!value || value.length > PROJECT_LIMITS.name) return { ok: false, reason: "invalid_name" };
        name = value;
      }

      let description = row.description ?? "";
      if (input.description !== undefined) {
        const value = input.description.trim();
        if (value.length > PROJECT_LIMITS.description) {
          return { ok: false, reason: "invalid_description" };
        }
        description = value;
      }

      let featuresJson = row.features_json;
      if (input.features !== undefined) {
        const features = normalizeFeatures(input.features);
        if (features === "invalid_feature") return { ok: false, reason: "invalid_feature" };
        featuresJson = JSON.stringify(features);
      }

      const at = now();
      const next: ProjectRow = {
        ...row,
        name,
        description,
        features_json: featuresJson,
        updated_at: at
      };

      await projects.update(next);
      await audits.record({
        userId: actor.userId,
        action: "project.update",
        target: row.slug,
        detail: JSON.stringify(input),
        ip: actor.ip,
        at
      });

      return { ok: true, project: toPublicProject(next) };
    },

    async setStatus(id: string, status: ProjectRow["status"], actor: ProjectActor): Promise<UpdateProjectResult> {
      const row = await projects.findById(id);
      if (!row) return { ok: false, reason: "not_found" };
      if (row.status === status) return { ok: true, project: toPublicProject(row) };

      const at = now();
      const next: ProjectRow = { ...row, status, updated_at: at };

      await projects.update(next);
      await audits.record({
        userId: actor.userId,
        action: status === "archived" ? "project.archive" : "project.restore",
        target: row.slug,
        detail: null,
        ip: actor.ip,
        at
      });

      return { ok: true, project: toPublicProject(next) };
    },

    // 有授权挂在这个项目下就不让删，避免考勤式的数据悬空
    async remove(id: string, actor: ProjectActor): Promise<RemoveProjectResult> {
      const row = await projects.findById(id);
      if (!row) return { ok: false, reason: "not_found" };

      if ((await licenses.countByProject(id)) > 0) return { ok: false, reason: "has_licenses" };

      const at = now();
      await projects.remove(id);
      await audits.record({
        userId: actor.userId,
        action: "project.delete",
        target: row.slug,
        detail: JSON.stringify({ name: row.name }),
        ip: actor.ip,
        at
      });

      return { ok: true };
    }
  };
}

export type ProjectUsecases = ReturnType<typeof createProjectUsecases>;
