import { Hono } from "hono";
import { createBackupUsecases } from "@beehive/core";
import { createD1Db } from "../db/d1.ts";
import type { AppEnv, Bindings } from "../env.ts";
import { CODES, fail, ok } from "../lib/envelope.ts";
import { requireAdmin, requireAuth } from "../middleware/requireAuth.ts";

function buildBackup(env: Bindings) {
  return createBackupUsecases(createD1Db(env.DB));
}

export const backupRoutes = new Hono<AppEnv>();

backupRoutes.use("*", requireAuth);

backupRoutes.get("/", requireAdmin, async (c) => {
  return c.json(ok({ backup: await buildBackup(c.env).exportAll() }));
});

backupRoutes.post("/", requireAdmin, async (c) => {
  const body = await c.req.json().catch(() => null);
  if (!body) return c.json(fail(CODES.badRequest, "request body must be an object"), 400);

  const result = await buildBackup(c.env).importAll(body, {
    userId: c.get("user").id,
    ip: c.req.header("cf-connecting-ip") ?? null
  });

  if (!result.ok) {
    if (result.reason === "invalid_backup") {
      return c.json(fail(CODES.backupInvalid, "backup payload is malformed"), 400);
    }
    if (result.reason === "unsupported_version") {
      return c.json(fail(CODES.backupVersionUnsupported, "backup version is not supported"), 400);
    }
    return c.json(fail(CODES.backupSlugConflict, "project slug already taken", { slug: result.detail }), 409);
  }

  return c.json(ok({ projects: result.projects, licenses: result.licenses }));
});
