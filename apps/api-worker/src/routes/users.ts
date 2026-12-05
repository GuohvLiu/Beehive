import { Hono } from "hono";
import { createUserUsecases, USER_LIMITS } from "@beehive/core";
import type { UserStatus } from "@beehive/core";
import { createD1Db } from "../db/d1.ts";
import type { AppEnv, Bindings } from "../env.ts";
import { CODES, fail, ok } from "../lib/envelope.ts";
import { requireAdmin, requireAuth } from "../middleware/requireAuth.ts";

const REASON_CODE = {
  invalid_username: CODES.userUsernameInvalid,
  invalid_password: CODES.userPasswordInvalid,
  duplicate_username: CODES.userUsernameDuplicated,
  not_found: CODES.userNotFound,
  protected_admin: CODES.userProtected,
  unchanged: CODES.userStatusUnchanged
} as const;

const REASON_STATUS = {
  invalid_username: 400,
  invalid_password: 400,
  duplicate_username: 409,
  not_found: 404,
  protected_admin: 409,
  unchanged: 409
} as const;

// 话术要用的边界值随错误一起给出去，前端不用自己记数字
const REASON_PARAMS = {
  invalid_username: { min: 2, max: USER_LIMITS.username },
  invalid_password: { min: USER_LIMITS.minPassword, max: USER_LIMITS.password },
  duplicate_username: {},
  not_found: {},
  protected_admin: {},
  unchanged: {}
} as const;

type FailureReason = keyof typeof REASON_CODE;

function buildUsers(env: Bindings) {
  return createUserUsecases(createD1Db(env.DB));
}

function isFailureReason(reason: string): reason is FailureReason {
  return reason in REASON_CODE;
}

export const userRoutes = new Hono<AppEnv>();

userRoutes.use("*", requireAuth);

userRoutes.get("/", requireAdmin, async (c) => {
  return c.json(ok({ users: await buildUsers(c.env).list() }));
});

// 只开放新建：角色固定 viewer，管理员无法在这里造出第二个管理员
userRoutes.post("/", requireAdmin, async (c) => {
  const body = (await c.req.json().catch(() => null)) as {
    username?: unknown;
    password?: unknown;
  } | null;

  if (!body || typeof body.username !== "string" || typeof body.password !== "string") {
    return c.json(fail(CODES.badRequest, "username and password are required", { fields: ["username", "password"] }), 400);
  }

  const result = await buildUsers(c.env).create(
    { username: body.username, password: body.password },
    { userId: c.get("user").id, ip: c.req.header("cf-connecting-ip") ?? null }
  );

  if (!result.ok) {
    if (!isFailureReason(result.reason)) {
      return c.json(fail(CODES.internalError, "unexpected create result"), 500);
    }

    return c.json(
      fail(REASON_CODE[result.reason], result.reason, REASON_PARAMS[result.reason]),
      REASON_STATUS[result.reason]
    );
  }

  return c.json(ok({ user: result.user }), 201);
});

userRoutes.post("/:id/status", requireAdmin, async (c) => {
  const body = (await c.req.json().catch(() => null)) as { status?: unknown } | null;
  const status = body?.status;

  if (status !== "active" && status !== "disabled") {
    return c.json(fail(CODES.badRequest, "status must be active or disabled"), 400);
  }

  const result = await buildUsers(c.env).setStatus(
    { id: c.req.param("id"), status: status as UserStatus },
    { userId: c.get("user").id, ip: c.req.header("cf-connecting-ip") ?? null }
  );

  if (!result.ok) {
    if (!isFailureReason(result.reason)) {
      return c.json(fail(CODES.internalError, "unexpected status result"), 500);
    }

    return c.json(
      fail(REASON_CODE[result.reason], result.reason, REASON_PARAMS[result.reason]),
      REASON_STATUS[result.reason]
    );
  }

  return c.json(ok({ user: result.user }));
});

userRoutes.delete("/:id", requireAdmin, async (c) => {
  const result = await buildUsers(c.env).remove(
    { id: c.req.param("id") },
    { userId: c.get("user").id, ip: c.req.header("cf-connecting-ip") ?? null }
  );

  if (!result.ok) {
    if (!isFailureReason(result.reason)) {
      return c.json(fail(CODES.internalError, "unexpected remove result"), 500);
    }

    return c.json(
      fail(REASON_CODE[result.reason], result.reason, REASON_PARAMS[result.reason]),
      REASON_STATUS[result.reason]
    );
  }

  return c.json(ok({ user: result.user }));
});
