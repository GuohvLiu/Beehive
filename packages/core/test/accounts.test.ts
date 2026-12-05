import assert from "node:assert/strict";
import test from "node:test";

import { hashPassword, verifyPassword } from "../src/auth/password.ts";
import type { Db, SqlValue } from "../src/db/types.ts";
import type { UserRow } from "../src/repository/types.ts";
import { createUserUsecases } from "../src/usecases/users.ts";

const KNOWN_PASSWORD = "Passw0rd!2026";

async function userRow(overrides: Partial<UserRow> = {}): Promise<UserRow> {
  return {
    id: "u-admin",
    username: "admin",
    password_hash: await hashPassword(KNOWN_PASSWORD),
    role: "admin",
    status: "active",
    created_at: 1767225600000,
    last_login_at: null,
    ...overrides
  };
}

function stubDb(seed: UserRow[]) {
  const written: Array<{ sql: string; params: SqlValue[] }> = [];

  const db: Db = {
    async query<T>(sql: string, params: SqlValue[] = []): Promise<T[]> {
      if (sql.includes("FROM users WHERE username = ?")) {
        return seed.filter((row) => row.username === params[0]).slice(0, 1) as T[];
      }
      if (sql.includes("FROM users WHERE id = ?")) {
        return seed.filter((row) => row.id === params[0]).slice(0, 1) as T[];
      }
      if (sql.includes("FROM users")) return seed as T[];
      return [] as T[];
    },

    async execute(sql: string, params: SqlValue[] = []): Promise<number> {
      written.push({ sql, params });
      return 1;
    }
  };

  return { db, written };
}

const actor = { userId: "u-admin", ip: "127.0.0.1" };
const passwordActor = { ...actor, currentSessionId: "s-current" };

test("改密：旧密码不对时拒绝，且不写库", async () => {
  const { db, written } = stubDb([await userRow()]);
  const result = await createUserUsecases(db).changeOwnPassword(
    { currentPassword: "wrong-password", newPassword: "NextPass!2026" },
    passwordActor
  );

  assert.deepEqual(result, { ok: false, reason: "invalid_current" });
  assert.equal(written.length, 0);
});

test("改密：新密码与旧密码相同直接拒绝", async () => {
  const { db, written } = stubDb([await userRow()]);
  const result = await createUserUsecases(db).changeOwnPassword(
    { currentPassword: KNOWN_PASSWORD, newPassword: KNOWN_PASSWORD },
    passwordActor
  );

  assert.deepEqual(result, { ok: false, reason: "same_password" });
  assert.equal(written.length, 0);
});

test("改密：新密码短于下限拒绝", async () => {
  const { db, written } = stubDb([await userRow()]);
  const result = await createUserUsecases(db).changeOwnPassword(
    { currentPassword: KNOWN_PASSWORD, newPassword: "short1234" },
    passwordActor
  );

  assert.deepEqual(result, { ok: false, reason: "invalid_password" });
  assert.equal(written.length, 0);
});

test("改密：落库的是新哈希，并吊销当前会话以外的所有会话", async () => {
  const { db, written } = stubDb([await userRow()]);
  const result = await createUserUsecases(db).changeOwnPassword(
    { currentPassword: KNOWN_PASSWORD, newPassword: "NextPass!2026" },
    passwordActor
  );

  assert.deepEqual(result, { ok: true });

  const update = written.find((item) => item.sql.startsWith("UPDATE users SET password_hash"));
  assert.ok(update);
  assert.equal(await verifyPassword("NextPass!2026", String(update.params[0])), true);

  const revoke = written.find((item) => item.sql.includes("SET revoked_at = ? WHERE user_id = ?"));
  assert.ok(revoke);
  assert.deepEqual(revoke.params.slice(1), ["u-admin", "s-current"]);

  const audit = written.find((item) => item.sql.startsWith("INSERT INTO audit_logs"));
  assert.ok(audit);
  assert.equal(audit.params[2], "user.password");
});

test("停用：管理员不能被停用", async () => {
  const { db, written } = stubDb([await userRow()]);
  const result = await createUserUsecases(db).setStatus({ id: "u-admin", status: "disabled" }, actor);

  assert.deepEqual(result, { ok: false, reason: "protected_admin" });
  assert.equal(written.length, 0);
});

test("停用只读账号：改状态、清会话、写审计", async () => {
  const viewer = await userRow({ id: "u-viewer", username: "liu", role: "viewer" });
  const { db, written } = stubDb([viewer]);
  const result = await createUserUsecases(db).setStatus({ id: "u-viewer", status: "disabled" }, actor);

  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.user.status, "disabled");

  assert.ok(written.find((item) => item.sql.startsWith("UPDATE users SET status")));
  assert.ok(written.find((item) => item.sql.includes("SET revoked_at = ? WHERE user_id = ?")));

  const audit = written.find((item) => item.sql.startsWith("INSERT INTO audit_logs"));
  assert.equal(audit?.params[2], "user.disable");
});

test("重复停用同一状态不做任何写操作", async () => {
  const viewer = await userRow({ id: "u-viewer", username: "liu", role: "viewer", status: "disabled" });
  const { db, written } = stubDb([viewer]);
  const result = await createUserUsecases(db).setStatus({ id: "u-viewer", status: "disabled" }, actor);

  assert.deepEqual(result, { ok: false, reason: "unchanged" });
  assert.equal(written.length, 0);
});

test("删除：管理员拦在用例里，不发任何语句", async () => {
  const { db, written } = stubDb([await userRow()]);
  const result = await createUserUsecases(db).remove({ id: "u-admin" }, actor);

  assert.deepEqual(result, { ok: false, reason: "protected_admin" });
  assert.equal(written.length, 0);
});

test("删除只读账号：先清会话再删人，最后写审计", async () => {
  const viewer = await userRow({ id: "u-viewer", username: "liu", role: "viewer" });
  const { db, written } = stubDb([viewer]);
  const result = await createUserUsecases(db).remove({ id: "u-viewer" }, actor);

  assert.equal(result.ok, true);
  assert.ok(written[0].sql.startsWith("DELETE FROM sessions"));
  assert.ok(written[1].sql.startsWith("DELETE FROM users"));

  const audit = written.find((item) => item.sql.startsWith("INSERT INTO audit_logs"));
  assert.equal(audit?.params[2], "user.delete");
});

test("账号簿对外只给公开字段，不含哈希", async () => {
  const { db } = stubDb([await userRow(), await userRow({ id: "u-viewer", username: "liu", role: "viewer" })]);
  const list = await createUserUsecases(db).list();

  assert.equal(list.length, 2);
  assert.deepEqual(Object.keys(list[0]).sort(), ["createdAt", "id", "lastLoginAt", "role", "status", "username"]);
});
