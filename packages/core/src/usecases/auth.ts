import { LOGIN_FAILURE_WINDOW_MS, MAX_LOGIN_FAILURES } from "../auth/constants.ts";
import { verifyPassword } from "../auth/password.ts";
import { createSessionToken, hashSessionToken } from "../auth/token.ts";
import type { Db } from "../db/types.ts";
import type { UserRow } from "../repository/types.ts";
import { createAuditLogsRepository } from "../repository/auditLogs.ts";
import { createLoginAttemptsRepository } from "../repository/loginAttempts.ts";
import { createSessionsRepository } from "../repository/sessions.ts";
import { createUsersRepository } from "../repository/users.ts";

// 对外身份只保留这几项，哈希与内部状态不出核心
export interface PublicUser {
  id: string;
  username: string;
  role: UserRow["role"];
  lastLoginAt: number | null;
}

function toPublicUser(user: UserRow, lastLoginAt: number | null = user.last_login_at): PublicUser {
  return { id: user.id, username: user.username, role: user.role, lastLoginAt };
}

export type LoginResult =
  | { ok: true; token: string; user: PublicUser }
  | { ok: false; reason: "invalid_credentials" | "disabled" | "throttled" };

export type CurrentUserResult = { ok: true; user: PublicUser } | { ok: false; reason: "anonymous" };

export interface AuthOptions {
  sessionTtlMs: number;
  maxFailures?: number;
  failureWindowMs?: number;
  // 时间源可注入，会话过期与限流窗口在测试里都不用等真实时间
  now?: () => number;
}

export function createAuthUsecases(db: Db, options: AuthOptions) {
  const users = createUsersRepository(db);
  const sessions = createSessionsRepository(db);
  const attempts = createLoginAttemptsRepository(db);
  const audits = createAuditLogsRepository(db);
  const now = options.now ?? (() => Date.now());
  const maxFailures = options.maxFailures ?? MAX_LOGIN_FAILURES;
  const failureWindowMs = options.failureWindowMs ?? LOGIN_FAILURE_WINDOW_MS;

  return {
    async login(input: {
      username: string;
      password: string;
      ip: string | null;
      userAgent: string | null;
    }): Promise<LoginResult> {
      const at = now();

      // 先看窗口内的失败次数，被拦住的请求不再继续比对密码
      const recentFailures = await attempts.countRecentFailures(input.username, at - failureWindowMs);
      if (recentFailures >= maxFailures) return { ok: false, reason: "throttled" };

      const user = await users.findByUsername(input.username);
      if (!user) {
        await attempts.record({ username: input.username, ip: input.ip, success: false, at });
        return { ok: false, reason: "invalid_credentials" };
      }

      const matched = await verifyPassword(input.password, user.password_hash);
      if (!matched) {
        await attempts.record({ username: input.username, ip: input.ip, success: false, at });
        return { ok: false, reason: "invalid_credentials" };
      }

      // 密码对了才暴露禁用状态，避免用错误提示反推账号是否存在
      if (user.status !== "active") {
        await audits.record({
          userId: user.id,
          action: "login.disabled",
          target: null,
          detail: null,
          ip: input.ip,
          at
        });
        return { ok: false, reason: "disabled" };
      }

      const token = createSessionToken();
      await sessions.insert({
        id: crypto.randomUUID(),
        user_id: user.id,
        token_hash: await hashSessionToken(token),
        expires_at: at + options.sessionTtlMs,
        revoked_at: null,
        ip: input.ip,
        user_agent: input.userAgent,
        created_at: at
      });
      await users.markLoggedIn(user.id, at);
      await attempts.record({ username: input.username, ip: input.ip, success: true, at });
      await audits.record({
        userId: user.id,
        action: "login.success",
        target: null,
        detail: null,
        ip: input.ip,
        at
      });

      return { ok: true, token, user: toPublicUser(user, at) };
    },

    async currentUser(token: string | null): Promise<CurrentUserResult> {
      if (!token) return { ok: false, reason: "anonymous" };

      const session = await sessions.findByTokenHash(await hashSessionToken(token));
      if (!session || session.revoked_at !== null || session.expires_at <= now()) {
        return { ok: false, reason: "anonymous" };
      }

      const user = await users.findById(session.user_id);
      if (!user) return { ok: false, reason: "anonymous" };

      return { ok: true, user: toPublicUser(user) };
    },

    async logout(token: string | null): Promise<boolean> {
      if (!token) return false;

      const session = await sessions.findByTokenHash(await hashSessionToken(token));
      if (!session) return false;

      const at = now();
      const revoked = await sessions.revoke(session.id, at);
      if (revoked > 0) {
        await audits.record({
          userId: session.user_id,
          action: "logout",
          target: null,
          detail: null,
          ip: session.ip,
          at
        });
      }
      return revoked > 0;
    }
  };
}

export type AuthUsecases = ReturnType<typeof createAuthUsecases>;
