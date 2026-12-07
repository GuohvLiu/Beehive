import { createAuditLogsRepository, createBackupRunsRepository, createBackupUsecases, createOpsUsecases } from "@beehive/core";
import { createD1Db } from "../db/d1.ts";
import type { Bindings } from "../env.ts";

const BACKUP_PREFIX = "backups/";
const DEFAULT_RETENTION_DAYS = 14;
const MAX_RETENTION_DAYS = 90;

export interface BackupOutcome {
  ok: boolean;
  key: string | null;
  size: number;
  at: number;
  message: string | null;
}

export function resolveRetentionDays(value: string | undefined): number {
  const parsed = Number(value ?? DEFAULT_RETENTION_DAYS);
  if (!Number.isFinite(parsed) || parsed < 1) return DEFAULT_RETENTION_DAYS;
  return Math.min(Math.floor(parsed), MAX_RETENTION_DAYS);
}

function objectKey(at: number): string {
  const stamp = new Date(at).toISOString().replace(/[:.]/g, "-");
  return `${BACKUP_PREFIX}beehive-${stamp}.json`;
}

// 越老的对象越先删；账号权限只管自己这个桶，前缀之外的键不碰
async function pruneBucket(bucket: R2Bucket, retentionDays: number, at: number): Promise<void> {
  const deadline = at - retentionDays * 86_400_000;
  let cursor: string | undefined;

  do {
    const listed = await bucket.list({ prefix: BACKUP_PREFIX, cursor, limit: 100 });
    const stale = listed.objects.filter((object) => object.uploaded.getTime() < deadline);
    for (const object of stale) await bucket.delete(object.key);
    cursor = listed.truncated ? listed.cursor : undefined;
  } while (cursor);
}

async function notify(env: Bindings, text: string): Promise<void> {
  if (!env.ALERT_WEBHOOK_URL) return;
  try {
    await fetch(env.ALERT_WEBHOOK_URL, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text })
    });
  } catch (error) {
    // 告警本身失败就只剩 Worker 日志可查，不再向上抛，避免把备份结论带偏
    console.error("alert webhook failed:", error);
  }
}

async function pingHealthcheck(env: Bindings): Promise<void> {
  if (!env.HEALTHCHECK_PING_URL) return;
  try {
    await fetch(env.HEALTHCHECK_PING_URL, { method: "GET" });
  } catch (error) {
    console.error("healthcheck ping failed:", error);
  }
}

export async function runBackup(
  env: Bindings,
  input: { trigger: "cron" | "manual"; actor?: { userId: string; ip: string | null } }
): Promise<BackupOutcome> {
  const db = createD1Db(env.DB);
  const runs = createBackupRunsRepository(db);
  const at = Date.now();

  let outcome: BackupOutcome = { ok: false, key: null, size: 0, at, message: null };

  try {
    if (!env.BACKUP_BUCKET) throw new Error("BACKUP_BUCKET is not bound");

    const backup = await createBackupUsecases(db).exportAll();
    const body = JSON.stringify(backup);
    const key = objectKey(at);

    await env.BACKUP_BUCKET.put(key, body, {
      httpMetadata: { contentType: "application/json; charset=utf-8" }
    });
    await pruneBucket(env.BACKUP_BUCKET, resolveRetentionDays(env.BACKUP_RETENTION_DAYS), at);

    outcome = { ok: true, key, size: body.length, at, message: null };
  } catch (error) {
    outcome = { ok: false, key: null, size: 0, at, message: error instanceof Error ? error.message : String(error) };
  }

  await runs.insert({
    id: crypto.randomUUID(),
    storage_key: outcome.key,
    size: outcome.ok ? outcome.size : null,
    status: outcome.ok ? "ok" : "failed",
    message: outcome.message,
    trigger: input.trigger,
    created_at: at
  });

  if (input.actor) {
    await createAuditLogsRepository(db).record({
      userId: input.actor.userId,
      action: "backup.run",
      target: outcome.key,
      detail: JSON.stringify({ trigger: input.trigger, ok: outcome.ok }),
      ip: input.actor.ip,
      at
    });
  }

  return outcome;
}

// 定时任务：先备份，再顺手清过期会话与旧备份台账，最后按结果打心跳或报警
export async function runScheduled(env: Bindings): Promise<void> {
  const db = createD1Db(env.DB);
  const retentionDays = resolveRetentionDays(env.BACKUP_RETENTION_DAYS);
  const outcome = await runBackup(env, { trigger: "cron" });

  await createOpsUsecases(db).housekeeping(retentionDays * 86_400_000);

  if (outcome.ok) {
    await pingHealthcheck(env);
    return;
  }

  await notify(
    env,
    `蜂巢授权平台备份失败：${outcome.message ?? "unknown error"}\n时间：${new Date(outcome.at).toISOString()}`
  );
}
