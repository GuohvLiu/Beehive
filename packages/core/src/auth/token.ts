import { bytesToBase64Url, encodeUtf8 } from "./base64.ts";

// 32 字节随机量，base64url 后 43 个字符，够长且能放进 Cookie
export function createSessionToken(): string {
  return bytesToBase64Url(crypto.getRandomValues(new Uint8Array(32)));
}

// 库里只存摘要：即使库被读走，也换不回能用的令牌
export async function hashSessionToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", encodeUtf8(token));
  return bytesToBase64Url(new Uint8Array(digest));
}
