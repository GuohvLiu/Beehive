import { hashPassword, verifyPassword } from "../auth/password.ts";
import type { Db } from "../db/types.ts";
import type { UserRow, UserStatus } from "../repository/types.ts";
import { createAuditLogsRepository } from "../repository/auditLogs.ts";
import { createSessionsRepository } from "../repository/sessions.ts";
import { createUsersRepository } from "../repository/users.ts";

export const USER_LIMITS = {
  username: 24,
  password: 64,
  minPassword: 10
} as const;

// 字母或数字开头结尾，中间允许 . _ -，2 到 24 位
const USERNAME_PATTERN = /^[a-zA-Z0-9](?:[a-zA-Z0-9._-]{0,22})[a-zA-Z0-9]$/;

export interface PublicAccount {
  id: string;
  username: string;
  role: UserRow["role"];
  status: UserStatus;
  createdAt: number;
  lastLoginAt: number | null;
}

export interface UserActor {
  userId: string;
  ip: string | null;
}

export interface PasswordActor extends UserActor {
  /** 当前这条会话保留，改密不该把自己踹下线 */
  currentSessionId: string | null;
}

export type CreateUserFailure = "invalid_username" | "invalid_password" | "duplicate_username";

export type CreateUserResult = { ok: true; user: PublicAccount } | { ok: false; reason: CreateUserFailure };

export type ChangePasswordFailure = "invalid_current" | "invalid_password" | "same_password" | "user_missing";

export type ChangePasswordResult = { ok: true } | { ok: false; reason: ChangePasswordFailure };

export type ManageFailure = "not_found" | "protected_admin" | "unchanged";

export type ManageResult = { ok: true; user: PublicAccount } | { ok: false; reason: ManageFailure };

function toPublicAccount(row: UserRow): PublicAccount {
  return {
    id: row.id,
    username: row.username,
    role: row.role,
    status: row.status,
    createdAt: row.created_at,
    lastLoginAt: row.last_login_at
  };
}

function isPasswordLengthValid(password: string): boolean {
  return password.length >= USER_LIMITS.minPassword && password.length <= USER_LIMITS.password;
}

export function createUserUsecases(db: Db, options: { now?: () => number } = {}) {
  const users = createUsersRepository(db);
  const sessions = createSessionsRepository(db);
  const audits = createAuditLogsRepository(db);
  const now = options.now ?? (() => Date.now());

  return {
    // 入参只有账号与密码：角色固定 viewer，admin 只由种子脚本产生，
    // 界面再怎么写也造不出第二个管理员
    async create(input: { username: string; password: string }, actor: UserActor): Promise<CreateUserResult> {
      const username = input.username.trim();
      if (!USERNAME_PATTERN.test(username)) return { ok: false, reason: "invalid_username" };

      if (!isPasswordLengthValid(input.password)) return { ok: false, reason: "invalid_password" };

      if (await users.findByUsername(username)) return { ok: false, reason: "duplicate_username" };

      const at = now();
      const row: UserRow = {
        id: crypto.randomUUID(),
        username,
        password_hash: await hashPassword(input.password),
        role: "viewer",
        status: "active",
        created_at: at,
        last_login_at: null
      };

      await users.insert(row);
      await audits.record({
        userId: actor.userId,
        action: "user.create",
        target: username,
        detail: JSON.stringify({ role: row.role }),
        ip: actor.ip,
        at
      });

      return { ok: true, user: toPublicAccount(row) };
    },

    async list(): Promise<PublicAccount[]> {
      const rows = await users.list();
      return rows.map(toPublicAccount);
    },

    // 自助改密：先验旧密码，改完把本人其它设备上的会话全部作废
    async changeOwnPassword(
      input: { currentPassword: string; newPassword: string },
      actor: PasswordActor
    ): Promise<ChangePasswordResult> {
      const user = await users.findById(actor.userId);
      if (!user) return { ok: false, reason: "user_missing" };

      if (!(await verifyPassword(input.currentPassword, user.password_hash))) {
        return { ok: false, reason: "invalid_current" };
      }

      if (!isPasswordLengthValid(input.newPassword)) return { ok: false, reason: "invalid_password" };
      if (input.newPassword === input.currentPassword) return { ok: false, reason: "same_password" };

      const at = now();
      await users.updatePassword(user.id, await hashPassword(input.newPassword));
      await sessions.revokeAllForUser(user.id, at, actor.currentSessionId);
      await audits.record({
        userId: user.id,
        action: "user.password",
        target: user.username,
        detail: null,
        ip: actor.ip,
        at
      });

      return { ok: true };
    },

    // 停用即回收：账号留着做审计追溯，会话立刻清空，人进不来
    async setStatus(input: { id: string; status: UserStatus }, actor: UserActor): Promise<ManageResult> {
      const user = await users.findById(input.id);
      if (!user) return { ok: false, reason: "not_found" };
      if (user.role === "admin") return { ok: false, reason: "protected_admin" };
      if (user.status === input.status) return { ok: false, reason: "unchanged" };

      const at = now();
      await users.updateStatus(user.id, input.status);
      if (input.status === "disabled") await sessions.revokeAllForUser(user.id, at, null);

      await audits.record({
        userId: actor.userId,
        action: input.status === "disabled" ? "user.disable" : "user.enable",
        target: user.username,
        detail: null,
        ip: actor.ip,
        at
      });

      return { ok: true, user: toPublicAccount({ ...user, status: input.status }) };
    },

    // 彻底删除只有只读账号会走，管理员那条路在仓储层还被 SQL 挡了一次
    async remove(input: { id: string }, actor: UserActor): Promise<ManageResult> {
      const user = await users.findById(input.id);
      if (!user) return { ok: false, reason: "not_found" };
      if (user.role === "admin") return { ok: false, reason: "protected_admin" };

      const at = now();
      await sessions.deleteForUser(user.id);
      const removed = await users.remove(user.id);
      if (removed === 0) return { ok: false, reason: "not_found" };

      await audits.record({
        userId: actor.userId,
        action: "user.delete",
        target: user.username,
        detail: null,
        ip: actor.ip,
        at
      });

      return { ok: true, user: toPublicAccount(user) };
    }
  };
}

export type UserUsecases = ReturnType<typeof createUserUsecases>;
