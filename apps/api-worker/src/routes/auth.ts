import { Hono } from "hono";
import type { AppEnv } from "../env.ts";
import { clearedSessionCookie, sessionCookie } from "../lib/cookies.ts";
import {
  createAuth,
  currentSessionId,
  isSecureOrigin,
  readSessionToken,
  resolveTtlHours,
  SESSION_COOKIE
} from "../lib/authContext.ts";
import { CODES, fail, ok } from "../lib/envelope.ts";
import { requireAuth } from "../middleware/requireAuth.ts";
import { createUserUsecases } from "@beehive/core";
import { createD1Db } from "../db/d1.ts";

export const authRoutes = new Hono<AppEnv>();

authRoutes.post("/login", async (c) => {
  const body = (await c.req.json().catch(() => null)) as { username?: unknown; password?: unknown } | null;

  if (!body || typeof body.username !== "string" || typeof body.password !== "string") {
    return c.json(fail(CODES.badRequest, "username and password are required"), 400);
  }

  const ttlHours = resolveTtlHours(c.env.SESSION_TTL_HOURS);
  const result = await createAuth(c.env).login({
    username: body.username.trim(),
    password: body.password,
    ip: c.req.header("cf-connecting-ip") ?? null,
    userAgent: c.req.header("user-agent") ?? null
  });

  if (!result.ok) {
    if (result.reason === "disabled") {
      return c.json(fail(CODES.accountDisabled, "account disabled"), 403);
    }
    if (result.reason === "throttled") {
      return c.json(fail(CODES.tooManyAttempts, "too many attempts"), 429);
    }
    return c.json(fail(CODES.invalidCredentials, "invalid credentials"), 401);
  }

  const secure = isSecureOrigin(c.env.APP_ORIGIN);
  c.header("Set-Cookie", sessionCookie(SESSION_COOKIE, result.token, ttlHours * 3600, secure));
  return c.json(ok({ user: result.user }));
});

authRoutes.get("/me", async (c) => {
  const result = await createAuth(c.env).currentUser(readSessionToken(c.req.header("cookie") ?? null));

  if (!result.ok) {
    return c.json(fail(CODES.unauthenticated, "session missing or expired"), 401);
  }

  return c.json(ok({ user: result.user }));
});

authRoutes.post("/logout", async (c) => {
  await createAuth(c.env).logout(readSessionToken(c.req.header("cookie") ?? null));

  c.header("Set-Cookie", clearedSessionCookie(SESSION_COOKIE, isSecureOrigin(c.env.APP_ORIGIN)));
  return c.json(ok(null));
});

// 自助改密：当场验旧密码，改完其它设备上的会话作废，当前这台继续用
authRoutes.post("/password", requireAuth, async (c) => {
  const body = (await c.req.json().catch(() => null)) as {
    currentPassword?: unknown;
    newPassword?: unknown;
  } | null;

  if (!body || typeof body.currentPassword !== "string" || typeof body.newPassword !== "string") {
    return c.json(fail(CODES.badRequest, "currentPassword and newPassword are required"), 400);
  }

  const token = readSessionToken(c.req.header("cookie") ?? null);
  const result = await createUserUsecases(createD1Db(c.env.DB)).changeOwnPassword(
    { currentPassword: body.currentPassword, newPassword: body.newPassword },
    {
      userId: c.get("user").id,
      currentSessionId: await currentSessionId(c.env, token),
      ip: c.req.header("cf-connecting-ip") ?? null
    }
  );

  if (!result.ok) {
    if (result.reason === "invalid_current") {
      return c.json(fail(CODES.userCurrentPasswordInvalid, "current password is wrong"), 400);
    }
    if (result.reason === "same_password") {
      return c.json(fail(CODES.userPasswordUnchanged, "new password equals current one"), 400);
    }
    if (result.reason === "invalid_password") {
      return c.json(fail(CODES.userPasswordInvalid, "invalid_password"), 400);
    }
    return c.json(fail(CODES.unauthenticated, "session missing or expired"), 401);
  }

  return c.json(ok(null));
});
