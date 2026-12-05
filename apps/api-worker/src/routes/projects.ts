import { Hono } from "hono";
import { createProjectUsecases, PROJECT_LIMITS } from "@beehive/core";
import { createD1Db } from "../db/d1.ts";
import type { AppEnv, Bindings } from "../env.ts";
import { CODES, fail, ok } from "../lib/envelope.ts";
import { requireAdmin, requireAuth } from "../middleware/requireAuth.ts";

// 校验失败按原因给各自的码，并把话术要用的边界值放进 data
const REASON_CODE = {
  invalid_name: CODES.projectNameInvalid,
  invalid_slug: CODES.projectSlugInvalid,
  invalid_description: CODES.projectDescriptionInvalid,
  invalid_feature: CODES.projectFeatureInvalid
} as const;

type InvalidReason = keyof typeof REASON_CODE;

const REASON_PARAMS = {
  invalid_name: { max: PROJECT_LIMITS.name },
  invalid_slug: { min: 2, max: PROJECT_LIMITS.slug },
  invalid_description: { max: PROJECT_LIMITS.description },
  invalid_feature: { max: PROJECT_LIMITS.features, maxLength: PROJECT_LIMITS.featureLength }
} as const;

function isInvalidReason(reason: string): reason is InvalidReason {
  return reason in REASON_CODE;
}

function rejectInvalid(reason: InvalidReason) {
  return fail(REASON_CODE[reason], reason, REASON_PARAMS[reason]);
}

function buildProjects(env: Bindings) {
  return createProjectUsecases(createD1Db(env.DB));
}

function readActor(c: { get: (key: "user") => { id: string } }, ip: string | null) {
  return { userId: c.get("user").id, ip };
}

export const projectRoutes = new Hono<AppEnv>();

projectRoutes.use("*", requireAuth);

projectRoutes.get("/", async (c) => {
  return c.json(ok({ projects: await buildProjects(c.env).list() }));
});

projectRoutes.post("/", requireAdmin, async (c) => {
  const body = (await c.req.json().catch(() => null)) as {
    name?: unknown;
    slug?: unknown;
    description?: unknown;
    features?: unknown;
  } | null;

  if (!body || typeof body.name !== "string" || typeof body.slug !== "string") {
    return c.json(fail(CODES.badRequest, "name and slug are required", { fields: ["name", "slug"] }), 400);
  }

  // 说明与功能项可以省略，省略按空值处理；给了但类型不对就是格式错误
  const description = body.description ?? "";
  if (typeof description !== "string") {
    return c.json(fail(CODES.badRequest, "description must be a string", { fields: ["description"] }), 400);
  }

  const features = body.features ?? [];
  if (!Array.isArray(features) || !features.every((item) => typeof item === "string")) {
    return c.json(fail(CODES.badRequest, "features must be a string array", { fields: ["features"] }), 400);
  }

  const result = await buildProjects(c.env).create(
    { name: body.name, slug: body.slug, description, features },
    readActor(c, c.req.header("cf-connecting-ip") ?? null)
  );

  if (!result.ok) {
    if (result.reason === "duplicate_slug") {
      const slug = body.slug.trim().toLowerCase();
      return c.json(fail(CODES.projectSlugDuplicated, "project slug already exists", { slug }), 409);
    }
    if (isInvalidReason(result.reason)) {
      return c.json(rejectInvalid(result.reason), 400);
    }
    return c.json(fail(CODES.internalError, "unexpected create result"), 500);
  }

  return c.json(ok({ project: result.project }), 201);
});

projectRoutes.put("/:id", requireAdmin, async (c) => {
  const body = (await c.req.json().catch(() => null)) as {
    name?: unknown;
    description?: unknown;
    features?: unknown;
  } | null;

  if (!body) {
    return c.json(fail(CODES.badRequest, "request body must be an object"), 400);
  }

  const patch: { name?: string; description?: string; features?: string[] } = {};

  if (body.name !== undefined) {
    if (typeof body.name !== "string") {
      return c.json(fail(CODES.badRequest, "name must be a string", { fields: ["name"] }), 400);
    }
    patch.name = body.name;
  }

  if (body.description !== undefined) {
    if (typeof body.description !== "string") {
      return c.json(fail(CODES.badRequest, "description must be a string", { fields: ["description"] }), 400);
    }
    patch.description = body.description;
  }

  if (body.features !== undefined) {
    if (!Array.isArray(body.features) || !body.features.every((item) => typeof item === "string")) {
      return c.json(fail(CODES.badRequest, "features must be a string array", { fields: ["features"] }), 400);
    }
    patch.features = body.features;
  }

  const result = await buildProjects(c.env).update(
    c.req.param("id"),
    patch,
    readActor(c, c.req.header("cf-connecting-ip") ?? null)
  );

  if (!result.ok) {
    if (result.reason === "not_found") {
      return c.json(fail(CODES.projectNotFound, "project not found"), 404);
    }
    if (isInvalidReason(result.reason)) {
      return c.json(rejectInvalid(result.reason), 400);
    }
    return c.json(fail(CODES.internalError, "unexpected update result"), 500);
  }

  return c.json(ok({ project: result.project }));
});

projectRoutes.post("/:id/archive", requireAdmin, async (c) => {
  const result = await buildProjects(c.env).setStatus(
    c.req.param("id"),
    "archived",
    readActor(c, c.req.header("cf-connecting-ip") ?? null)
  );

  if (!result.ok) return c.json(fail(CODES.projectNotFound, "project not found"), 404);
  return c.json(ok({ project: result.project }));
});

projectRoutes.post("/:id/restore", requireAdmin, async (c) => {
  const result = await buildProjects(c.env).setStatus(
    c.req.param("id"),
    "active",
    readActor(c, c.req.header("cf-connecting-ip") ?? null)
  );

  if (!result.ok) return c.json(fail(CODES.projectNotFound, "project not found"), 404);
  return c.json(ok({ project: result.project }));
});

projectRoutes.delete("/:id", requireAdmin, async (c) => {
  const result = await buildProjects(c.env).remove(
    c.req.param("id"),
    readActor(c, c.req.header("cf-connecting-ip") ?? null)
  );

  if (!result.ok) {
    if (result.reason === "has_licenses") {
      return c.json(fail(CODES.projectHasLicenses, "project still has licenses"), 409);
    }
    return c.json(fail(CODES.projectNotFound, "project not found"), 404);
  }

  return c.json(ok(null));
});
