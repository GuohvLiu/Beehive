import { Hono } from "hono";
import { createAuditUsecases } from "@beehive/core";
import { createD1Db } from "../db/d1.ts";
import type { AppEnv } from "../env.ts";
import { ok } from "../lib/envelope.ts";
import { requireAdmin, requireAuth } from "../middleware/requireAuth.ts";

export const auditRoutes = new Hono<AppEnv>();

// 审计里是账号动作与 IP，只有管理员能翻
auditRoutes.use("*", requireAuth, requireAdmin);

auditRoutes.get("/", async (c) => {
  const page = await createAuditUsecases(createD1Db(c.env.DB)).list({
    page: c.req.query("page"),
    pageSize: c.req.query("pageSize"),
    action: c.req.query("action")
  });

  return c.json(ok(page));
});
