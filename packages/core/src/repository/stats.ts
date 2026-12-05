import type { Db } from "../db/types.ts";

export interface OverviewCounts {
  accounts: number;
  activeAccounts: number;
  projects: number;
  archivedProjects: number;
  licenses: number;
  activeLicenses: number;
  expiredLicenses: number;
  revokedLicenses: number;
  /** 还生效但 30 天内到期，运维页要提示续期 */
  expiringLicenses: number;
}

export const EXPIRING_WINDOW_MS = 30 * 24 * 3_600_000;

export function createStatsRepository(db: Db) {
  const count = async (sql: string, params: Array<string | number> = []): Promise<number> => {
    const rows = await db.query<{ total: number }>(sql, params);
    return rows[0]?.total ?? 0;
  };

  return {
    async overview(now: number): Promise<OverviewCounts> {
      const [accounts, activeAccounts, projects, archivedProjects, licenses, activeLicenses] = await Promise.all([
        count("SELECT COUNT(*) AS total FROM users"),
        count("SELECT COUNT(*) AS total FROM users WHERE status = 'active'"),
        count("SELECT COUNT(*) AS total FROM projects WHERE status = 'active'"),
        count("SELECT COUNT(*) AS total FROM projects WHERE status = 'archived'"),
        count("SELECT COUNT(*) AS total FROM licenses"),
        // 有效 = 未吊销且（无到期时间或到期时间还在未来）
        count(
          "SELECT COUNT(*) AS total FROM licenses WHERE status = 'active' AND (expires_at IS NULL OR expires_at > ?)",
          [now]
        )
      ]);

      const [expiredLicenses, revokedLicenses, expiringLicenses] = await Promise.all([
        count("SELECT COUNT(*) AS total FROM licenses WHERE status = 'active' AND expires_at IS NOT NULL AND expires_at <= ?", [
          now
        ]),
        count("SELECT COUNT(*) AS total FROM licenses WHERE status = 'revoked'"),
        count(
          `SELECT COUNT(*) AS total FROM licenses
           WHERE status = 'active' AND expires_at IS NOT NULL AND expires_at > ? AND expires_at <= ?`,
          [now, now + EXPIRING_WINDOW_MS]
        )
      ]);

      return {
        accounts,
        activeAccounts,
        projects,
        archivedProjects,
        licenses,
        activeLicenses,
        expiredLicenses,
        revokedLicenses,
        expiringLicenses
      };
    }
  };
}

export type StatsRepository = ReturnType<typeof createStatsRepository>;
