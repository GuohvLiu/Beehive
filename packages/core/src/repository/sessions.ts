import type { Db } from "../db/types.ts";
import type { SessionRow } from "./types.ts";

const SESSION_COLUMNS = "id, user_id, token_hash, expires_at, revoked_at, ip, user_agent, created_at";

export function createSessionsRepository(db: Db) {
  return {
    async insert(row: SessionRow): Promise<void> {
      await db.execute(`INSERT INTO sessions (${SESSION_COLUMNS}) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`, [
        row.id,
        row.user_id,
        row.token_hash,
        row.expires_at,
        row.revoked_at,
        row.ip,
        row.user_agent,
        row.created_at
      ]);
    },

    async findByTokenHash(tokenHash: string): Promise<SessionRow | null> {
      const rows = await db.query<SessionRow>(`SELECT ${SESSION_COLUMNS} FROM sessions WHERE token_hash = ? LIMIT 1`, [
        tokenHash
      ]);
      return rows[0] ?? null;
    },

    // 只吊销还活着的会话，重复调用不会把已吊销的时间戳覆盖成新的
    async revoke(id: string, at: number): Promise<number> {
      return db.execute("UPDATE sessions SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL", [at, id]);
    },

    // 改密、停用这类动作要让本人其它设备立刻失效；exceptId 留给当前这台设备
    async revokeAllForUser(userId: string, at: number, exceptId: string | null): Promise<number> {
      return db.execute("UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL AND id IS NOT ?", [
        at,
        userId,
        exceptId
      ]);
    },

    // 删账号前先清会话，否则外键会挡住删除
    async deleteForUser(userId: string): Promise<number> {
      return db.execute("DELETE FROM sessions WHERE user_id = ?", [userId]);
    },

    async deleteExpired(before: number): Promise<number> {
      return db.execute("DELETE FROM sessions WHERE expires_at < ?", [before]);
    }
  };
}

export type SessionsRepository = ReturnType<typeof createSessionsRepository>;
