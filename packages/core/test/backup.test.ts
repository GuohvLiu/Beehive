import assert from "node:assert/strict";
import test from "node:test";

import type { Db, SqlValue } from "../src/db/types.ts";
import type { LicenseRow, ProjectRow } from "../src/repository/types.ts";
import { BACKUP_VERSION, createBackupUsecases, parseBackupFile } from "../src/usecases/backup.ts";

function projectRow(overrides: Partial<ProjectRow> = {}): ProjectRow {
  return {
    id: "p-1",
    slug: "demo-app",
    name: "演示应用",
    description: null,
    features_json: '["export","batch"]',
    status: "active",
    created_at: 1767225600000,
    updated_at: 1767225600000,
    ...overrides
  };
}

function licenseRow(overrides: Partial<LicenseRow> = {}): LicenseRow {
  return {
    id: "lic-1",
    project_id: "p-1",
    machine_id: "DEMO-MACHINE-001",
    customer_json: '{"name":"示例科技有限公司"}',
    features_json: '["export"]',
    max_users: 5,
    max_devices: null,
    issued_at: 1767225600000,
    expires_at: null,
    key_id: "0123456789abcdef",
    signature: "c2lnbmF0dXJl",
    content: '{"v":2}',
    status: "active",
    revoked_at: null,
    revoked_reason: null,
    created_at: 1767225600000,
    ...overrides
  };
}

function backupFile(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    version: BACKUP_VERSION,
    exportedAt: 1767225600000,
    projects: [projectRow()],
    licenses: [licenseRow()],
    ...overrides
  };
}

// 只认仓储真正会发的那几条语句：按 id / slug 找单个、按 ORDER BY 取全量、按 COUNT 判存在
function createStubDb(seed: { projects?: ProjectRow[]; licenses?: LicenseRow[] } = {}) {
  const projects = seed.projects ?? [];
  const licenses = seed.licenses ?? [];
  const executed: string[] = [];

  const db: Db = {
    async query<T>(sql: string, params: SqlValue[] = []): Promise<T[]> {
      if (sql.startsWith("SELECT COUNT(*) AS n FROM licenses")) {
        const hit = licenses.some((row) => row.id === params[0]);
        return [{ n: hit ? 1 : 0 }] as T[];
      }

      if (sql.includes("FROM projects")) {
        if (sql.includes("ORDER BY")) return projects as T[];

        const field = sql.includes("WHERE slug = ?") ? "slug" : "id";
        const hit = projects.find((row) => row[field] === params[0]);
        return (hit ? [hit] : []) as T[];
      }

      if (sql.includes("FROM licenses")) {
        if (sql.includes("ORDER BY")) return licenses as T[];

        const hit = licenses.find((row) => row.id === params[0]);
        return (hit ? [hit] : []) as T[];
      }

      return [] as T[];
    },

    async execute(sql: string): Promise<number> {
      executed.push(sql);
      return 1;
    }
  };

  return { db, executed };
}

const actor = { userId: "u-1", ip: "127.0.0.1" };

test("完整备份原样解析，null 字段保留", () => {
  const parsed = parseBackupFile(backupFile());

  assert.ok(parsed);
  assert.equal(parsed.version, BACKUP_VERSION);
  assert.equal(parsed.projects.length, 1);
  assert.equal(parsed.licenses.length, 1);
  assert.equal(parsed.licenses[0].max_devices, null);
  assert.equal(parsed.licenses[0].expires_at, null);
});

test("授权缺 signature 就整份拒绝", () => {
  const broken = { ...licenseRow(), signature: undefined };

  assert.equal(parseBackupFile(backupFile({ licenses: [broken] })), null);
});

test("项目状态不在枚举里就整份拒绝", () => {
  const broken = { ...projectRow(), status: "deleted" };

  assert.equal(parseBackupFile(backupFile({ projects: [broken] })), null);
});

test("授权状态不在枚举里就整份拒绝", () => {
  const broken = { ...licenseRow(), status: "expired" };

  assert.equal(parseBackupFile(backupFile({ licenses: [broken] })), null);
});

test("projects 或 licenses 不是数组就整份拒绝", () => {
  assert.equal(parseBackupFile(backupFile({ projects: {} })), null);
  assert.equal(parseBackupFile(backupFile({ licenses: null })), null);
  assert.equal(parseBackupFile(null), null);
  assert.equal(parseBackupFile("{}"), null);
});

test("数字字段写成字符串就整份拒绝", () => {
  const broken = { ...licenseRow(), issued_at: "1767225600000" };

  assert.equal(parseBackupFile(backupFile({ licenses: [broken] })), null);
});

test("空备份是合法的，不报错", () => {
  const parsed = parseBackupFile(backupFile({ projects: [], licenses: [] }));

  assert.ok(parsed);
  assert.deepEqual(parsed, { version: BACKUP_VERSION, projects: [], licenses: [] });
});

test("版本不符直接拒绝，且不动数据库", async () => {
  const { db, executed } = createStubDb();
  const result = await createBackupUsecases(db).importAll(backupFile({ version: BACKUP_VERSION + 1 }), actor);

  assert.deepEqual(result, { ok: false, reason: "unsupported_version" });
  assert.equal(executed.length, 0);
});

test("结构不对时给出 invalid_backup，不写库", async () => {
  const { db, executed } = createStubDb();
  const result = await createBackupUsecases(db).importAll({ version: BACKUP_VERSION }, actor);

  assert.deepEqual(result, { ok: false, reason: "invalid_backup" });
  assert.equal(executed.length, 0);
});

test("导入空备份成功、计数为 0，只写一条审计", async () => {
  const { db, executed } = createStubDb();
  const result = await createBackupUsecases(db).importAll(backupFile({ projects: [], licenses: [] }), actor);

  assert.deepEqual(result, { ok: true, projects: 0, licenses: 0 });
  assert.equal(executed.length, 1);
  assert.match(executed[0], /INSERT INTO audit_logs/);
});

test("id 没占但 slug 被别的项目占着，报出是哪个标识", async () => {
  const { db, executed } = createStubDb({ projects: [projectRow({ id: "p-other" })] });
  const result = await createBackupUsecases(db).importAll(backupFile({ licenses: [] }), actor);

  assert.deepEqual(result, { ok: false, reason: "slug_conflict", detail: "demo-app" });
  assert.equal(executed.length, 0);
});

test("同 id 的项目走更新，新项目走插入", async () => {
  const { db, executed } = createStubDb({ projects: [projectRow()] });
  const extra = projectRow({ id: "p-2", slug: "second-app", name: "第二个应用" });
  const result = await createBackupUsecases(db).importAll(
    backupFile({ projects: [projectRow(), extra], licenses: [] }),
    actor
  );

  assert.deepEqual(result, { ok: true, projects: 2, licenses: 0 });
  assert.equal(executed.filter((sql) => sql.startsWith("UPDATE projects")).length, 1);
  assert.equal(executed.filter((sql) => sql.startsWith("INSERT INTO projects")).length, 1);
  assert.equal(executed.filter((sql) => sql.startsWith("INSERT INTO audit_logs")).length, 1);
});

test("已存在的授权走更新，计数按行数算", async () => {
  const { db, executed } = createStubDb({ projects: [projectRow()], licenses: [licenseRow()] });
  const result = await createBackupUsecases(db).importAll(backupFile(), actor);

  assert.deepEqual(result, { ok: true, projects: 1, licenses: 1 });
  assert.equal(executed.filter((sql) => sql.startsWith("UPDATE licenses")).length, 1);
  assert.equal(executed.filter((sql) => sql.startsWith("INSERT INTO licenses")).length, 0);
});

test("导出的备份能被自己的解析器接受", async () => {
  const { db } = createStubDb({ projects: [projectRow()], licenses: [licenseRow()] });
  const exported = await createBackupUsecases(db).exportAll();
  const parsed = parseBackupFile(exported);

  assert.ok(parsed);
  assert.equal(parsed.projects.length, 1);
  assert.equal(parsed.licenses.length, 1);
});
