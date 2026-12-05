import type { Db, SqlValue } from "../db/types.ts";
import type { LicenseListRow, LicenseRow, LicenseStatus } from "./types.ts";

const LICENSE_COLUMNS =
  "id, project_id, machine_id, customer_json, features_json, max_users, max_devices, issued_at, expires_at, key_id, signature, content, status, revoked_at, revoked_reason, created_at";

// 清单与详情都要项目名，干脆连表取，避免前端逐条再查
const LICENSE_SELECT = `SELECT
  l.id, l.project_id, l.machine_id, l.customer_json, l.features_json, l.max_users, l.max_devices,
  l.issued_at, l.expires_at, l.key_id, l.signature, l.content, l.status, l.revoked_at,
  l.revoked_reason, l.created_at, p.slug AS project_slug, p.name AS project_name
FROM licenses l
JOIN projects p ON p.id = l.project_id`;

export interface LicenseFilter {
  status?: LicenseStatus;
  projectId?: string;
  keyword?: string;
  limit?: number;
}

export function createLicensesRepository(db: Db) {
  return {
    // 删项目前先看有没有授权挂在下面，避免把人家的授权记录删成孤儿
    async countByProject(projectId: string): Promise<number> {
      const rows = await db.query<{ n: number }>("SELECT COUNT(*) AS n FROM licenses WHERE project_id = ?", [
        projectId
      ]);
      return rows[0]?.n ?? 0;
    },

    async findDetailById(id: string): Promise<LicenseListRow | null> {
      const rows = await db.query<LicenseListRow>(`${LICENSE_SELECT} WHERE l.id = ? LIMIT 1`, [id]);
      return rows[0] ?? null;
    },

    async list(filter: LicenseFilter = {}): Promise<LicenseListRow[]> {
      const where: string[] = [];
      const params: SqlValue[] = [];

      if (filter.status) {
        where.push("l.status = ?");
        params.push(filter.status);
      }
      if (filter.projectId) {
        where.push("l.project_id = ?");
        params.push(filter.projectId);
      }
      if (filter.keyword) {
        where.push("(l.machine_id LIKE ? OR l.customer_json LIKE ?)");
        const like = `%${filter.keyword}%`;
        params.push(like, like);
      }

      const clause = where.length > 0 ? ` WHERE ${where.join(" AND ")}` : "";
      params.push(filter.limit ?? 200);

      return db.query<LicenseListRow>(`${LICENSE_SELECT}${clause} ORDER BY l.created_at DESC LIMIT ?`, params);
    },

    async insert(row: LicenseRow): Promise<void> {
      await db.execute(
        `INSERT INTO licenses (${LICENSE_COLUMNS}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          row.id,
          row.project_id,
          row.machine_id,
          row.customer_json,
          row.features_json,
          row.max_users,
          row.max_devices,
          row.issued_at,
          row.expires_at,
          row.key_id,
          row.signature,
          row.content,
          row.status,
          row.revoked_at,
          row.revoked_reason,
          row.created_at
        ]
      );
    },

    // 备份导入要按 id 判断是新增还是覆盖，只看存在性
    async exists(id: string): Promise<boolean> {
      const rows = await db.query<{ n: number }>("SELECT COUNT(*) AS n FROM licenses WHERE id = ?", [id]);
      return (rows[0]?.n ?? 0) > 0;
    },

    // 覆盖写整行，包含状态与吊销痕迹，用于整份还原
    async update(row: LicenseRow): Promise<void> {
      await db.execute(
        `UPDATE licenses SET project_id = ?, machine_id = ?, customer_json = ?, features_json = ?,
          max_users = ?, max_devices = ?, issued_at = ?, expires_at = ?, key_id = ?, signature = ?,
          content = ?, status = ?, revoked_at = ?, revoked_reason = ?, created_at = ?
        WHERE id = ?`,
        [
          row.project_id,
          row.machine_id,
          row.customer_json,
          row.features_json,
          row.max_users,
          row.max_devices,
          row.issued_at,
          row.expires_at,
          row.key_id,
          row.signature,
          row.content,
          row.status,
          row.revoked_at,
          row.revoked_reason,
          row.created_at,
          row.id
        ]
      );
    },

    // 备份要连未联表的原始行，避免 join 出多余字段
    async listAll(): Promise<LicenseRow[]> {
      return db.query<LicenseRow>(`SELECT ${LICENSE_COLUMNS} FROM licenses ORDER BY created_at DESC`, []);
    },

    async setStatus(
      id: string,
      status: LicenseStatus,
      revokedAt: number | null,
      revokedReason: string | null
    ): Promise<number> {
      return db.execute("UPDATE licenses SET status = ?, revoked_at = ?, revoked_reason = ? WHERE id = ?", [
        status,
        revokedAt,
        revokedReason,
        id
      ]);
    }
  };
}

export type LicensesRepository = ReturnType<typeof createLicensesRepository>;
