export function readCookie(header: string | null, name: string): string | null {
  if (!header) return null;

  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key !== name) continue;
    try {
      return decodeURIComponent(rest.join("="));
    } catch {
      return null;
    }
  }
  return null;
}

export function sessionCookie(name: string, token: string, maxAgeSeconds: number, secure: boolean): string {
  return withFlags(name, encodeURIComponent(token), maxAgeSeconds, secure);
}

export function clearedSessionCookie(name: string, secure: boolean): string {
  return withFlags(name, "", 0, secure);
}

// HttpOnly 让 JS 读不到令牌；SameSite=Lax 挡住跨站提交；Secure 只在 https 下加
function withFlags(name: string, value: string, maxAgeSeconds: number, secure: boolean): string {
  const flags = [`${name}=${value}`, "Path=/", `Max-Age=${maxAgeSeconds}`, "HttpOnly", "SameSite=Lax"];
  if (secure) flags.push("Secure");
  return flags.join("; ");
}
