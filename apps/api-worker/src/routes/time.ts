import { Hono } from "hono";
import type { AppEnv } from "../env.ts";
import { ok } from "../lib/envelope.ts";

// 客户端在授权冻结状态下也要能校时，这条不挂登录校验，只读服务器时间
export const timeRoutes = new Hono<AppEnv>();

timeRoutes.get("/", (c) => {
  const serverTime = Date.now();

  return c.json(
    ok({
      serverTime,
      iso: new Date(serverTime).toISOString(),
      timezone: "UTC+8",
      version: "1.0"
    })
  );
});
