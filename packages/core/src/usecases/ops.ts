import type { Db } from "../db/types.ts";
import { createBackupRunsRepository, type BackupRunRow } from "../repository/backupRuns.ts";
import { createSessionsRepository } from "../repository/sessions.ts";
import { createStatsRepository, type OverviewCounts } from "../repository/stats.ts";

// 一天一备，超过这个时长没有新备份就说明定时任务没跑
export const BACKUP_STALE_HOURS = 36;

export type OpsIssueCode = "backup_missing" | "backup_failed" | "licenses_expiring";

export interface OpsIssue {
  code: OpsIssueCode;
  level: "warning" | "error";
  detail: Record<string, number>;
}

export interface PublicBackupRun {
  id: string;
  key: string | null;
  size: number | null;
  status: "ok" | "failed";
  message: string | null;
  trigger: "cron" | "manual";
  createdAt: number;
}

export interface OpsStatus {
  checkedAt: number;
  counts: OverviewCounts;
  backup: {
    configured: boolean;
    lastRun: PublicBackupRun | null;
    recent: PublicBackupRun[];
    staleHours: number;
  };
  issues: OpsIssue[];
}

// 库里是下划线列名，出去统一成前端用的驼峰
function toPublicRun(row: BackupRunRow): PublicBackupRun {
  return {
    id: row.id,
    key: row.storage_key,
    size: row.size,
    status: row.status,
    message: row.message,
    trigger: row.trigger,
    createdAt: row.created_at
  };
}

export function createOpsUsecases(db: Db, options: { now?: () => number } = {}) {
  const stats = createStatsRepository(db);
  const runs = createBackupRunsRepository(db);
  const sessions = createSessionsRepository(db);
  const now = options.now ?? (() => Date.now());

  return {
    async status(input: { backupConfigured: boolean; recentLimit?: number }): Promise<OpsStatus> {
      const at = now();
      const [counts, recent] = await Promise.all([stats.overview(at), runs.recent(input.recentLimit ?? 5)]);
      const lastRun = recent[0] ?? null;
      const issues: OpsIssue[] = [];

      if (!lastRun) {
        if (input.backupConfigured) issues.push({ code: "backup_missing", level: "error", detail: { hours: 0 } });
      } else if (lastRun.status === "failed") {
        issues.push({ code: "backup_failed", level: "error", detail: { at: lastRun.created_at } });
      } else if (at - lastRun.created_at > BACKUP_STALE_HOURS * 3_600_000) {
        issues.push({
          code: "backup_missing",
          level: "error",
          detail: { hours: Math.round((at - lastRun.created_at) / 3_600_000) }
        });
      }

      if (counts.expiringLicenses > 0) {
        issues.push({ code: "licenses_expiring", level: "warning", detail: { count: counts.expiringLicenses } });
      }

      return {
        checkedAt: at,
        counts,
        backup: {
          configured: input.backupConfigured,
          lastRun: lastRun ? toPublicRun(lastRun) : null,
          recent: recent.map(toPublicRun),
          staleHours: BACKUP_STALE_HOURS
        },
        issues
      };
    },

    // 会话过期清理与旧备份记录回收都由定时任务顺带做，跑一次就够
    async housekeeping(retentionMs: number): Promise<{ sessions: number; backupRuns: number }> {
      const at = now();
      const removedSessions = await sessions.deleteExpired(at);
      const backupRuns = await runs.trim(at - retentionMs);
      return { sessions: removedSessions, backupRuns };
    }
  };
}

export type OpsUsecases = ReturnType<typeof createOpsUsecases>;
