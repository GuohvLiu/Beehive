import type { Db } from "../db/types.ts";

const COLUMNS = "id, user_id, action, target, detail_json, ip, created_at";

export interface AuditLogRow {
  id: string;
  user_id: string | null;
  action: string;
  target: string | null;
  detail_json: string | null;
  ip: string | null;
  created_at: number;
}

// 列表要顺带显示是谁做的，user_id 可能为空（登录失败时还不知道是谁）
export interface AuditLogListRow extends AuditLogRow {
  username: string | null;
}

export function createAuditLogsRepository(db: Db) {
  return {
    // detail 由调用方决定结构，这里只存序列化后的字符串，避免核心层关心业务字段
    async record(input: {
      userId: string | null;
      action: string;
      target: string | null;
      detail: string | null;
      ip: string | null;
      at: number;
    }): Promise<void> {
      await db.execute(`INSERT INTO audit_logs (${COLUMNS}) VALUES (?, ?, ?, ?, ?, ?, ?)`, [
        crypto.randomUUID(),
        input.userId,
        input.action,
        input.target,
        input.detail,
        input.ip,
        input.at
      ]);
    },

    async list(input: { action: string | null; limit: number; offset: number }): Promise<AuditLogListRow[]> {
      const where = input.action ? "WHERE a.action = ?" : "";
      const params = input.action ? [input.action, input.limit, input.offset] : [input.limit, input.offset];

      return db.query<AuditLogListRow>(
        `SELECT a.id, a.user_id, a.action, a.target, a.detail_json, a.ip, a.created_at, u.username AS username
         FROM audit_logs a LEFT JOIN users u ON u.id = a.user_id
         ${where}
         ORDER BY a.created_at DESC
         LIMIT ? OFFSET ?`,
        params
      );
    },

    async count(action: string | null): Promise<number> {
      const where = action ? "WHERE action = ?" : "";
      const rows = await db.query<{ total: number }>(
        `SELECT COUNT(*) AS total FROM audit_logs ${where}`,
        action ? [action] : []
      );
      return rows[0]?.total ?? 0;
    },

    // 筛选项来自库里真出现过的动作，不维护第二份白名单
    async actions(): Promise<string[]> {
      const rows = await db.query<{ action: string }>(
        "SELECT DISTINCT action FROM audit_logs ORDER BY action ASC"
      );
      return rows.map((row) => row.action);
    }
  };
}

export type AuditLogsRepository = ReturnType<typeof createAuditLogsRepository>;
