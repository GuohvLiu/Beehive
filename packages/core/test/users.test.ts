import assert from "node:assert/strict";
import test from "node:test";

import { verifyPassword } from "../src/auth/password.ts";
import type { Db, SqlValue } from "../src/db/types.ts";
import type { UserRow } from "../src/repository/types.ts";
import { createUserUsecases } from "../src/usecases/users.ts";

function userRow(overrides: Partial<UserRow> = {}): UserRow {
  return {
    id: "u-admin",
    username: "admin",
    password_hash: "pbkdf2_sha256$100000$c2FsdA==$aGFzaA==",
    role: "admin",
    status: "active",
    created_at: 1767225600000,
    last_login_at: null,
    ...overrides
  };
}

function createStubDb(seed: UserRow[] = []) {
  const written: Array<{ sql: string; params: SqlValue[] }> = [];

  const db: Db = {
    async query<T>(sql: string, params: SqlValue[] = []): Promise<T[]> {
      if (sql.includes("FROM users")) {
        const hit = seed.find((row) => row.username === params[0]);
        return (hit ? [hit] : []) as T[];
      }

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

test("新建账号的角色固定为 viewer", async () => {
  const { db } = createStubDb([userRow()]);
  const result = await createUserUsecases(db).create({ username: "liu", password: "Passw0rd!2026" }, actor);

  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.user.role, "viewer");
  assert.equal(result.user.username, "liu");
});

test("落库的是 PBKDF2 哈希，不是明文", async () => {
  const { db, written } = createStubDb([userRow()]);
  const result = await createUserUsecases(db).create({ username: "liu", password: "Passw0rd!2026" }, actor);

  assert.equal(result.ok, true);
  const insert = written.find((item) => item.sql.startsWith("INSERT INTO users"));
  assert.ok(insert);

  const stored = insert.params[2] as string;
  assert.match(stored, /^pbkdf2_sha256\$\d+\$/);
  assert.equal(stored.includes("Passw0rd!2026"), false);
  assert.equal(await verifyPassword("Passw0rd!2026", stored), true);
});

test("账号重名直接拒绝，且不写库", async () => {
  const { db, written } = createStubDb([userRow()]);
  const result = await createUserUsecases(db).create({ username: "admin", password: "Passw0rd!2026" }, actor);

  assert.deepEqual(result, { ok: false, reason: "duplicate_username" });
  assert.equal(written.length, 0);
});

test("密码短于下限拒绝", async () => {
  const { db, written } = createStubDb([userRow()]);
  const result = await createUserUsecases(db).create({ username: "liu", password: "123456789" }, actor);

  assert.deepEqual(result, { ok: false, reason: "invalid_password" });
  assert.equal(written.length, 0);
});

test("账号格式不对拒绝：太短、带空格、下划线开头", async () => {
  const { db } = createStubDb([userRow()]);
  const usecases = createUserUsecases(db);

  for (const username of ["l", "liu guo", "_liu", "刘国辉"]) {
    const result = await usecases.create({ username, password: "Passw0rd!2026" }, actor);
    assert.deepEqual(result, { ok: false, reason: "invalid_username" }, username);
  }
});

test("账号两侧空格会被去掉，再按去空格后的值判断重名", async () => {
  const { db } = createStubDb([userRow()]);
  const result = await createUserUsecases(db).create({ username: "  admin  ", password: "Passw0rd!2026" }, actor);

  assert.deepEqual(result, { ok: false, reason: "duplicate_username" });
});

test("建号成功会写一条 user.create 审计，target 是账号名", async () => {
  const { db, written } = createStubDb([userRow()]);
  const result = await createUserUsecases(db).create({ username: "liu", password: "Passw0rd!2026" }, actor);

  assert.equal(result.ok, true);
  const audit = written.find((item) => item.sql.startsWith("INSERT INTO audit_logs"));
  assert.ok(audit);
  assert.equal(audit.params[2], "user.create");
  assert.equal(audit.params[3], "liu");
  assert.deepEqual(JSON.parse(String(audit.params[4])), { role: "viewer" });
});
