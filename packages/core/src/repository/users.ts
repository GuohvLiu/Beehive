import type { Db } from "../db/types.ts";
import type { UserRow } from "./types.ts";

const USER_COLUMNS = "id, username, password_hash, role, status, created_at, last_login_at";

export function createUsersRepository(db: Db) {
  const selectOne = async (where: string, value: string): Promise<UserRow | null> => {
    const rows = await db.query<UserRow>(`SELECT ${USER_COLUMNS} FROM users WHERE ${where} = ? LIMIT 1`, [value]);
    return rows[0] ?? null;
  };

  return {
    findByUsername(username: string): Promise<UserRow | null> {
      return selectOne("username", username);
    },

    findById(id: string): Promise<UserRow | null> {
      return selectOne("id", id);
    },

    async insert(row: UserRow): Promise<void> {
      await db.execute(`INSERT INTO users (${USER_COLUMNS}) VALUES (?, ?, ?, ?, ?, ?, ?)`, [
        row.id,
        row.username,
        row.password_hash,
        row.role,
        row.status,
        row.created_at,
        row.last_login_at
      ]);
    },

    async markLoggedIn(userId: string, at: number): Promise<void> {
      await db.execute("UPDATE users SET last_login_at = ? WHERE id = ?", [at, userId]);
    },

    // 账号簿按建立时间排，界面不需要再排一次
    async list(): Promise<UserRow[]> {
      return db.query<UserRow>(`SELECT ${USER_COLUMNS} FROM users ORDER BY created_at ASC`);
    },

    async updateStatus(id: string, status: UserRow["status"]): Promise<number> {
      return db.execute("UPDATE users SET status = ? WHERE id = ?", [status, id]);
    },

    async updatePassword(id: string, passwordHash: string): Promise<number> {
      return db.execute("UPDATE users SET password_hash = ? WHERE id = ?", [passwordHash, id]);
    },

    // 管理员不能从这条路消失，SQL 里再挡一道，用例判断之外还有兜底
    async remove(id: string): Promise<number> {
      return db.execute("DELETE FROM users WHERE id = ? AND role <> 'admin'", [id]);
    }
  };
}

export type UsersRepository = ReturnType<typeof createUsersRepository>;
