import type { Db } from "../db/types.ts";

const COLUMNS = "id, storage_key, size, status, message, trigger, created_at";

export interface BackupRunRow {
  id: string;
  /** 备份对象在桶里的路径，失败时为空 */
  storage_key: string | null;
  size: number | null;
  status: "ok" | "failed";
  message: string | null;
  trigger: "cron" | "manual";
  created_at: number;
}

export function createBackupRunsRepository(db: Db) {
  return {
    async insert(row: BackupRunRow): Promise<void> {
      await db.execute(`INSERT INTO backup_runs (${COLUMNS}) VALUES (?, ?, ?, ?, ?, ?, ?)`, [
        row.id,
        row.storage_key,
        row.size,
        row.status,
        row.message,
        row.trigger,
        row.created_at
      ]);
    },

    // 运维页只看最近几次，够判断“昨天那趟跑没跑成”
    async recent(limit: number): Promise<BackupRunRow[]> {
      return db.query<BackupRunRow>(`SELECT ${COLUMNS} FROM backup_runs ORDER BY created_at DESC LIMIT ?`, [limit]);
    },

    async latest(): Promise<BackupRunRow | null> {
      const rows = await db.query<BackupRunRow>(`SELECT ${COLUMNS} FROM backup_runs ORDER BY created_at DESC LIMIT 1`);
      return rows[0] ?? null;
    },

    // 只留最近若干条记录，越老的行随备份对象一起清掉
    async trim(before: number): Promise<number> {
      return db.execute("DELETE FROM backup_runs WHERE created_at < ?", [before]);
    }
  };
}

export type BackupRunsRepository = ReturnType<typeof createBackupRunsRepository>;
