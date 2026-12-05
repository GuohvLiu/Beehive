import { createAuthUsecases, createSessionsRepository, hashSessionToken } from "@beehive/core";
import type { Bindings } from "../env.ts";
import { createD1Db } from "../db/d1.ts";
import { readCookie } from "./cookies.ts";

export const SESSION_COOKIE = "bh_session";
const FALLBACK_TTL_HOURS = 12;

export function resolveTtlHours(value: string | undefined): number {
  const parsed = Number(value ?? FALLBACK_TTL_HOURS);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : FALLBACK_TTL_HOURS;
}

export function isSecureOrigin(origin: string | undefined): boolean {
  return (origin ?? "").startsWith("https://");
}

export function createAuth(env: Bindings) {
  const ttlHours = resolveTtlHours(env.SESSION_TTL_HOURS);
  return createAuthUsecases(createD1Db(env.DB), { sessionTtlMs: ttlHours * 3_600_000 });
}

export function readSessionToken(cookieHeader: string | null): string | null {
  return readCookie(cookieHeader, SESSION_COOKIE);
}

// 改密要留当前这条会话，路由得先知道它是哪一条
export async function currentSessionId(env: Bindings, token: string | null): Promise<string | null> {
  if (!token) return null;

  const session = await createSessionsRepository(createD1Db(env.DB)).findByTokenHash(await hashSessionToken(token));
  return session?.id ?? null;
}
