import { createMiddleware } from "hono/factory";
import type { AppEnv } from "../env.ts";

// 接口只回 JSON、只被同源页面调用：脚本与样式都收紧到 self，
// Element Plus 走的是内联样式，所以 style-src 必须留着 unsafe-inline
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "manifest-src 'self'",
  "worker-src 'self'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "object-src 'none'"
].join("; ");

// 后台页面不该进搜索结果：响应头再挡一层，静态资源另有 _headers
export const securityHeaders = createMiddleware<AppEnv>(async (c, next) => {
  c.header("Content-Security-Policy", CSP);
  c.header("X-Content-Type-Options", "nosniff");
  c.header("X-Frame-Options", "DENY");
  c.header("Referrer-Policy", "no-referrer");
  c.header("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  c.header("X-Robots-Tag", "noindex, nofollow");

  // 授权与账号数据不能进浏览器缓存与中间缓存
  if (c.req.path.startsWith("/api/")) c.header("Cache-Control", "no-store");

  if ((c.env.APP_ORIGIN ?? "").startsWith("https://")) {
    c.header("Strict-Transport-Security", "max-age=15552000; includeSubDomains");
  }

  await next();
});
