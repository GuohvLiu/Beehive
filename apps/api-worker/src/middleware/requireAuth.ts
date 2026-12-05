import { createMiddleware } from "hono/factory";
import type { AppEnv } from "../env.ts";
import { createAuth, readSessionToken } from "../lib/authContext.ts";
import { CODES, fail } from "../lib/envelope.ts";

export const requireAuth = createMiddleware<AppEnv>(async (c, next) => {
  const token = readSessionToken(c.req.header("cookie") ?? null);
  const result = await createAuth(c.env).currentUser(token);

  if (!result.ok) {
    return c.json(fail(CODES.unauthenticated, "session missing or expired"), 401);
  }

  c.set("user", result.user);
  await next();
});

// 必须挂在 requireAuth 之后，读的是它写进去的 user
export const requireAdmin = createMiddleware<AppEnv>(async (c, next) => {
  if (c.get("user").role !== "admin") {
    return c.json(fail(CODES.forbidden, "role not allowed"), 403);
  }
  await next();
});
