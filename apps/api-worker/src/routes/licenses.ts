import { Hono } from "hono";
import { createLicenseUsecases, LICENSE_LIMITS, PROJECT_LIMITS } from "@beehive/core";
import type { LicenseStatus } from "@beehive/core";
import { createD1Db } from "../db/d1.ts";
import type { AppEnv, Bindings } from "../env.ts";
import { CODES, fail, ok } from "../lib/envelope.ts";
import { requireAdmin, requireAuth } from "../middleware/requireAuth.ts";

const REASON_CODE = {
  invalid_machine: CODES.licenseMachineInvalid,
  invalid_customer: CODES.licenseCustomerInvalid,
  invalid_feature: CODES.licenseFeatureInvalid,
  invalid_max_users: CODES.licenseMaxUsersInvalid,
  invalid_max_devices: CODES.licenseMaxDevicesInvalid,
  invalid_expires_at: CODES.licenseExpiresAtInvalid,
  invalid_reason: CODES.licenseRevokeReasonInvalid
} as const;

type InvalidReason = keyof typeof REASON_CODE;

const REASON_PARAMS = {
  invalid_machine: { max: LICENSE_LIMITS.machineId },
  invalid_customer: { max: LICENSE_LIMITS.customerName, maxNote: LICENSE_LIMITS.customerNote },
  invalid_feature: { max: PROJECT_LIMITS.features, maxLength: PROJECT_LIMITS.featureLength },
  invalid_max_users: { min: 1, max: LICENSE_LIMITS.quantity },
  invalid_max_devices: { min: 1, max: LICENSE_LIMITS.quantity },
  invalid_expires_at: null,
  invalid_reason: { max: LICENSE_LIMITS.revokeReason }
} as const;

function isInvalidReason(reason: string): reason is InvalidReason {
  return reason in REASON_CODE;
}

function buildLicenses(env: Bindings) {
  return createLicenseUsecases(createD1Db(env.DB), {
    privateKeyPem: env.LICENSE_PRIVATE_KEY,
    publicKeyPem: env.LICENSE_PUBLIC_KEY
  });
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readActor(c: { get: (key: "user") => { id: string } }, ip: string | null) {
  return { userId: c.get("user").id, ip };
}

export const licenseRoutes = new Hono<AppEnv>();

licenseRoutes.use("*", requireAuth);

licenseRoutes.get("/", async (c) => {
  const status = c.req.query("status") || undefined;
  if (status !== undefined && status !== "active" && status !== "revoked") {
    return c.json(fail(CODES.badRequest, "status must be active or revoked", { fields: ["status"] }), 400);
  }

  const licenses = await buildLicenses(c.env).list({
    status: status as LicenseStatus | undefined,
    projectId: c.req.query("projectId") || undefined,
    keyword: c.req.query("keyword") || undefined
  });

  return c.json(ok({ licenses }));
});

licenseRoutes.post("/", requireAdmin, async (c) => {
  // 密钥没配就直接说服务端没准备好，别让请求进到签名那一步
  if (!c.env.LICENSE_PRIVATE_KEY || !c.env.LICENSE_PUBLIC_KEY) {
    return c.json(fail(CODES.licenseKeyUnavailable, "license key pair is not configured"), 500);
  }

  const body = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return c.json(fail(CODES.badRequest, "request body must be an object"), 400);

  if (typeof body.projectId !== "string" || !body.projectId.trim()) {
    return c.json(fail(CODES.badRequest, "projectId is required", { fields: ["projectId"] }), 400);
  }

  const machineId = body.machineId ?? "";
  if (typeof machineId !== "string") {
    return c.json(fail(CODES.badRequest, "machineId must be a string", { fields: ["machineId"] }), 400);
  }

  // 客户信息整体可省；给了就必须是对象，三个可选字段只能是字符串
  const rawCustomer = body.customer ?? {};
  if (!isPlainObject(rawCustomer)) {
    return c.json(fail(CODES.badRequest, "customer must be an object", { fields: ["customer"] }), 400);
  }

  const customer: { name?: string; contact?: string; note?: string } = {};
  for (const key of ["name", "contact", "note"] as const) {
    const value = rawCustomer[key];
    if (value === undefined) continue;
    if (typeof value !== "string") {
      return c.json(fail(CODES.badRequest, `customer.${key} must be a string`, { fields: [`customer.${key}`] }), 400);
    }
    customer[key] = value;
  }

  const features = body.features ?? [];
  if (!Array.isArray(features) || !features.every((item) => typeof item === "string")) {
    return c.json(fail(CODES.badRequest, "features must be a string array", { fields: ["features"] }), 400);
  }

  // 数量允许省略或给 null，表示不限；给了就只能是数字，越界交给用例判
  const quantities: { maxUsers?: number | null; maxDevices?: number | null } = {};
  for (const key of ["maxUsers", "maxDevices"] as const) {
    const value = body[key];
    if (value === undefined || value === null) continue;
    if (typeof value !== "number") {
      return c.json(fail(CODES.badRequest, `${key} must be a number or null`, { fields: [key] }), 400);
    }
    quantities[key] = value;
  }

  const rawExpiresAt = body.expiresAt;
  if (rawExpiresAt !== undefined && rawExpiresAt !== null && typeof rawExpiresAt !== "number") {
    return c.json(fail(CODES.badRequest, "expiresAt must be a number or null", { fields: ["expiresAt"] }), 400);
  }

  const result = await buildLicenses(c.env).issue(
    {
      projectId: body.projectId,
      machineId,
      customer,
      features,
      maxUsers: quantities.maxUsers,
      maxDevices: quantities.maxDevices,
      expiresAt: rawExpiresAt ?? null
    },
    readActor(c, c.req.header("cf-connecting-ip") ?? null)
  );

  if (!result.ok) {
    if (result.reason === "project_not_found") {
      return c.json(fail(CODES.licenseProjectNotFound, "project not found"), 404);
    }
    if (result.reason === "project_archived") {
      return c.json(fail(CODES.licenseProjectArchived, "project is archived"), 409);
    }
    if (result.reason === "key_mismatch") {
      return c.json(fail(CODES.licenseKeyMismatch, "private key does not match public key"), 500);
    }
    if (isInvalidReason(result.reason)) {
      return c.json(fail(REASON_CODE[result.reason], result.reason, REASON_PARAMS[result.reason]), 400);
    }
    return c.json(fail(CODES.internalError, "unexpected issue result"), 500);
  }

  return c.json(ok({ license: result.license, content: result.content }), 201);
});

// 下载走文件流，不套信封：浏览器拿到的是能直接存盘的 .lic
licenseRoutes.get("/:id/content", async (c) => {
  const found = await buildLicenses(c.env).content(c.req.param("id"));
  if (!found) return c.json(fail(CODES.licenseNotFound, "license not found"), 404);

  const filename = `${found.license.projectSlug}-${found.license.id.slice(0, 8)}.lic`;
  return c.body(found.content, 200, {
    "Content-Type": "text/plain; charset=utf-8",
    "Content-Disposition": `attachment; filename="${filename}"`
  });
});

licenseRoutes.post("/:id/revoke", requireAdmin, async (c) => {
  const body = (await c.req.json().catch(() => null)) as { reason?: unknown } | null;

  if (body && body.reason !== undefined && typeof body.reason !== "string") {
    return c.json(fail(CODES.badRequest, "reason must be a string", { fields: ["reason"] }), 400);
  }

  const result = await buildLicenses(c.env).revoke(
    c.req.param("id"),
    body?.reason as string | undefined,
    readActor(c, c.req.header("cf-connecting-ip") ?? null)
  );

  if (!result.ok) {
    if (result.reason === "not_found") {
      return c.json(fail(CODES.licenseNotFound, "license not found"), 404);
    }
    if (result.reason === "already_revoked") {
      return c.json(fail(CODES.licenseAlreadyRevoked, "license is already revoked"), 409);
    }
    if (isInvalidReason(result.reason)) {
      return c.json(fail(REASON_CODE[result.reason], result.reason, REASON_PARAMS[result.reason]), 400);
    }
    return c.json(fail(CODES.internalError, "unexpected revoke result"), 500);
  }

  return c.json(ok({ license: result.license }));
});
