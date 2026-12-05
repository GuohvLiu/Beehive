import type { Db } from "../db/types.ts";
import type { ProjectRow } from "./types.ts";

const PROJECT_COLUMNS = "id, slug, name, description, features_json, status, created_at, updated_at";

export function createProjectsRepository(db: Db) {
  const selectOne = async (where: string, value: string): Promise<ProjectRow | null> => {
    const rows = await db.query<ProjectRow>(`SELECT ${PROJECT_COLUMNS} FROM projects WHERE ${where} = ? LIMIT 1`, [
      value
    ]);
    return rows[0] ?? null;
  };

  return {
    async list(): Promise<ProjectRow[]> {
      return db.query<ProjectRow>(`SELECT ${PROJECT_COLUMNS} FROM projects ORDER BY created_at DESC`, []);
    },

    findBySlug(slug: string): Promise<ProjectRow | null> {
      return selectOne("slug", slug);
    },

    findById(id: string): Promise<ProjectRow | null> {
      return selectOne("id", id);
    },

    async insert(row: ProjectRow): Promise<void> {
      await db.execute(`INSERT INTO projects (${PROJECT_COLUMNS}) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`, [
        row.id,
        row.slug,
        row.name,
        row.description,
        row.features_json,
        row.status,
        row.created_at,
        row.updated_at
      ]);
    },

    // slug 不参与更新：它被授权内容引用，改了两边就对不上
    async update(row: ProjectRow): Promise<void> {
      await db.execute(
        "UPDATE projects SET name = ?, description = ?, features_json = ?, status = ?, updated_at = ? WHERE id = ?",
        [row.name, row.description, row.features_json, row.status, row.updated_at, row.id]
      );
    },

    async remove(id: string): Promise<number> {
      return db.execute("DELETE FROM projects WHERE id = ?", [id]);
    }
  };
}

export type ProjectsRepository = ReturnType<typeof createProjectsRepository>;
