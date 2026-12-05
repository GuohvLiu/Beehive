import type { Db } from "../db/types.ts";
import { createAuditLogsRepository } from "../repository/auditLogs.ts";

export const AUDIT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

export interface AuditEntry {
  id: string;
  action: string;
  target: string | null;
  actor: string | null;
  ip: string | null;
  detail: unknown;
  createdAt: number;
}

export interface AuditPage {
  items: AuditEntry[];
  total: number;
  page: number;
  pageSize: number;
  actions: string[];
}

function positiveInt(value: unknown, fallback: number, max: number): number {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return Math.min(Math.floor(parsed), max);
}

// detail 存的是调用方给的 JSON 串，解析失败就原样给出，不让一条坏数据毁掉整页
function parseDetail(raw: string | null): unknown {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return raw;
  }
}

export function createAuditUsecases(db: Db) {
  const audits = createAuditLogsRepository(db);

  return {
    async list(query: { page?: unknown; pageSize?: unknown; action?: unknown }): Promise<AuditPage> {
      const page = positiveInt(query.page, 1, 100_000);
      const pageSize = positiveInt(query.pageSize, AUDIT_PAGE_SIZE, MAX_PAGE_SIZE);
      const action = typeof query.action === "string" && query.action.trim() ? query.action.trim() : null;

      const [rows, total, actions] = await Promise.all([
        audits.list({ action, limit: pageSize, offset: (page - 1) * pageSize }),
        audits.count(action),
        audits.actions()
      ]);

      return {
        items: rows.map((row) => ({
          id: row.id,
          action: row.action,
          target: row.target,
          actor: row.username,
          ip: row.ip,
          detail: parseDetail(row.detail_json),
          createdAt: row.created_at
        })),
        total,
        page,
        pageSize,
        actions
      };
    }
  };
}

export type AuditUsecases = ReturnType<typeof createAuditUsecases>;
