import { Hono } from "hono";
import { createOpsUsecases } from "@beehive/core";
import { createD1Db } from "../db/d1.ts";
import type { AppEnv } from "../env.ts";
import { CODES, fail, ok } from "../lib/envelope.ts";
import { runBackup } from "../lib/backupJob.ts";
import { requireAdmin, requireAuth } from "../middleware/requireAuth.ts";

export const opsRoutes = new Hono<AppEnv>();

opsRoutes.use("*", requireAuth, requireAdmin);

opsRoutes.get("/status", async (c) => {
  const status = await createOpsUsecases(createD1Db(c.env.DB)).status({
    backupConfigured: Boolean(c.env.BACKUP_BUCKET)
  });

  return c.json(ok(status));
});

// 手动跑一次备份：部署完想立刻确认桶通不通，不用等到第二天凌晨
opsRoutes.post("/backup", async (c) => {
  const outcome = await runBackup(c.env, {
    trigger: "manual",
    actor: { userId: c.get("user").id, ip: c.req.header("cf-connecting-ip") ?? null }
  });

  if (!outcome.ok) {
    return c.json(fail(CODES.backupRunFailed, outcome.message ?? "backup failed"), 500);
  }

  return c.json(ok({ key: outcome.key, size: outcome.size, at: outcome.at }));
});
