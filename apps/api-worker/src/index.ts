import { Hono } from "hono";
import { createD1Db } from "./db/d1.ts";
import type { AppEnv, Bindings } from "./env.ts";
import { runScheduled } from "./lib/backupJob.ts";
import { CODES, fail, ok } from "./lib/envelope.ts";
import { securityHeaders } from "./middleware/securityHeaders.ts";
import { auditRoutes } from "./routes/audit.ts";
import { authRoutes } from "./routes/auth.ts";
import { backupRoutes } from "./routes/backup.ts";
import { licenseRoutes } from "./routes/licenses.ts";
import { opsRoutes } from "./routes/ops.ts";
import { projectRoutes } from "./routes/projects.ts";
import { timeRoutes } from "./routes/time.ts";
import { userRoutes } from "./routes/users.ts";

const app = new Hono<AppEnv>();
const HEALTH_VERSION = "1.0.0";

app.use("*", securityHeaders);

// 驱动配错是整个进程都不该跑的状态，在门口一次拦住，后面每个处理器都不用重复判断
app.use("/api/*", async (c, next) => {
  if (c.env.DB_DRIVER !== "d1") {
    return c.json(
      fail(CODES.driverMismatch, `DB_DRIVER is ${c.env.DB_DRIVER ?? "(unset)"}, worker entry only supports d1`),
      500
    );
  }
  await next();
});

app.route("/api/auth", authRoutes);
app.route("/api/projects", projectRoutes);
app.route("/api/licenses", licenseRoutes);
app.route("/api/time", timeRoutes);
app.route("/api/backup", backupRoutes);
app.route("/api/users", userRoutes);
app.route("/api/audit-logs", auditRoutes);
app.route("/api/ops", opsRoutes);

app.get("/api/health", async (c) => {
  const db = createD1Db(c.env.DB);

  let rows: Array<{ ok: number }> = [];
  let dbReason = "";
  try {
    rows = await db.query<{ ok: number }>("SELECT 1 AS ok");
  } catch (error) {
    dbReason = error instanceof Error ? error.message : String(error);
  }

  const dbAlive = rows[0]?.ok === 1;
  if (!dbAlive) {
    return c.json(fail(CODES.databaseUnavailable, `D1 unavailable: ${dbReason || "query returned nothing"}`), 503);
  }

  return c.json(
    ok({
      service: "beehive-api",
      version: HEALTH_VERSION,
      driver: "d1",
      db: "up",
      time: new Date().toISOString()
    })
  );
});

// 没匹配到任何路由也走信封，前端不用为 404 单独写一套解析
app.notFound((c) => c.json(fail(CODES.notFound, `route not found: ${c.req.method} ${c.req.path}`), 404));

// 兜底异常：日志留在 Worker 侧，响应只说“内部错误”，不把堆栈带给客户端
app.onError((error, c) => {
  console.error("unhandled error:", error);
  return c.json(fail(CODES.internalError, "internal error"), 500);
});

// 定时任务只做备份与清理，站点请求仍走上面的 Hono 应用
export default {
  fetch: app.fetch,
  async scheduled(controller: ScheduledController, env: Bindings): Promise<void> {
    console.log(`scheduled run at ${new Date(controller.scheduledTime).toISOString()}`);
    await runScheduled(env);
  }
} satisfies ExportedHandler<Bindings>;
