import type { Db } from "../db/types.ts";

const COLUMNS = "id, username, ip, success, created_at";

export function createLoginAttemptsRepository(db: Db) {
  return {
    async record(input: { username: string; ip: string | null; success: boolean; at: number }): Promise<void> {
      await db.execute(`INSERT INTO login_attempts (${COLUMNS}) VALUES (?, ?, ?, ?, ?)`, [
        crypto.randomUUID(),
        input.username,
        input.ip,
        input.success ? 1 : 0,
        input.at
      ]);
    },

    // 只按用户名统计：换 IP 也拦得住，单管理员场景下这比按 IP 更有效
    async countRecentFailures(username: string, since: number): Promise<number> {
      const rows = await db.query<{ total: number }>(
        "SELECT COUNT(*) AS total FROM login_attempts WHERE username = ? AND success = 0 AND created_at >= ?",
        [username, since]
      );
      return rows[0]?.total ?? 0;
    },

    async deleteOlderThan(before: number): Promise<number> {
      return db.execute("DELETE FROM login_attempts WHERE created_at < ?", [before]);
    }
  };
}
