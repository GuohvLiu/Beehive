import assert from "node:assert/strict";
import test from "node:test";

import type { Db, SqlValue } from "../src/db/types.ts";
import { createAuditUsecases } from "../src/usecases/audit.ts";
import { createOpsUsecases } from "../src/usecases/ops.ts";

const NOW = 1767225600000;
const HOUR = 3_600_000;

function auditDb(rows: Array<Record<string, unknown>>) {
  const calls: Array<{ sql: string; params: SqlValue[] }> = [];

  const db: Db = {
    async query<T>(sql: string, params: SqlValue[] = []): Promise<T[]> {
      calls.push({ sql, params });
      // 统计类查询按表给 0，避免把审计行数当成授权到期数
      if (sql.includes("COUNT(*)")) {
        const isAuditCount = sql.includes("FROM audit_logs");
        return [{ total: isAuditCount ? rows.length : 0 }] as T[];
      }
      if (sql.includes("DISTINCT action")) return rows.map((row) => ({ action: row.action })) as T[];
      return rows as T[];
    },
    async execute(): Promise<number> {
      return 1;
    }
  };

  return { db, calls };
}

test("审计列表把 detail 解析成对象，actor 取的是 join 出来的账号名", async () => {
  const { db } = auditDb([
    {
      id: "a1",
      user_id: "u-admin",
      action: "license.revoke",
      target: "lic-1",
      detail_json: '{"reason":"客户换机"}',
      ip: "1.2.3.4",
      created_at: NOW,
      username: "admin"
    }
  ]);

  const page = await createAuditUsecases(db).list({});
  assert.equal(page.items.length, 1);
  assert.deepEqual(page.items[0].detail, { reason: "客户换机" });
  assert.equal(page.items[0].actor, "admin");
});

test("detail 不是合法 JSON 时原样给出，不影响整页", async () => {
  const { db } = auditDb([
    { id: "a1", user_id: null, action: "login.success", target: null, detail_json: "not-json", ip: null, created_at: NOW, username: null }
  ]);

  const page = await createAuditUsecases(db).list({});
  assert.equal(page.items[0].detail, "not-json");
  assert.equal(page.items[0].actor, null);
});

test("分页参数被夹紧：非法页号回落到第一页，页长不超过上限", async () => {
  const { db, calls } = auditDb([]);
  const usecases = createAuditUsecases(db);

  const first = await usecases.list({ page: "abc", pageSize: "999" });
  assert.equal(first.page, 1);
  assert.equal(first.pageSize, 100);

  const third = await usecases.list({ page: 3, pageSize: 10 });
  assert.equal(third.page, 3);
  const pages = calls.filter((call) => call.sql.includes("LIMIT ? OFFSET ?"));
  assert.deepEqual(pages[pages.length - 1].params, [10, 20]);
});

test("按动作筛选时 SQL 带 WHERE，且参数只剩一个动作名", async () => {
  const { db, calls } = auditDb([]);
  await createAuditUsecases(db).list({ action: "user.delete", page: 1, pageSize: 20 });

  const filtered = calls.filter((call) => call.sql.includes("WHERE a.action = ?"));
  assert.ok(filtered.length > 0);
  assert.deepEqual(filtered[0].params.slice(0, 1), ["user.delete"]);
});

test("运维状态：配了桶却一次没备过，报 backup_missing", async () => {
  const { db } = auditDb([]);
  const status = await createOpsUsecases(db, { now: () => NOW }).status({ backupConfigured: true });

  assert.equal(status.issues.some((issue) => issue.code === "backup_missing"), true);
});

test("运维状态：没绑桶就不拿备份缺失烦人", async () => {
  const { db } = auditDb([]);
  const status = await createOpsUsecases(db, { now: () => NOW }).status({ backupConfigured: false });

  assert.equal(status.issues.some((issue) => issue.code === "backup_missing"), false);
});

test("运维状态：上一次备份失败优先报 backup_failed", async () => {
  const { db } = auditDb([
    { id: "r1", storage_key: null, size: null, status: "failed", message: "bucket missing", trigger: "cron", created_at: NOW - HOUR }
  ]);
  const status = await createOpsUsecases(db, { now: () => NOW }).status({ backupConfigured: true });

  assert.equal(status.issues.some((issue) => issue.code === "backup_failed"), true);
  assert.equal(status.issues.some((issue) => issue.code === "backup_missing"), false);
});

test("运维状态：备份成功但超过 36 小时没新的，按停摆处理", async () => {
  const stale = auditDb([
    { id: "r1", storage_key: "backups/x.json", size: 10, status: "ok", message: null, trigger: "cron", created_at: NOW - 40 * HOUR }
  ]);
  const staleStatus = await createOpsUsecases(stale.db, { now: () => NOW }).status({ backupConfigured: true });
  assert.equal(staleStatus.issues.some((issue) => issue.code === "backup_missing"), true);

  const fresh = auditDb([
    { id: "r2", storage_key: "backups/x.json", size: 10, status: "ok", message: null, trigger: "cron", created_at: NOW - 2 * HOUR }
  ]);
  const freshStatus = await createOpsUsecases(fresh.db, { now: () => NOW }).status({ backupConfigured: true });
  assert.equal(freshStatus.issues.length, 0);
});
