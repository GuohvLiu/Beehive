import { DEFAULT_PBKDF2_ITERATIONS } from "./constants.ts";
import { base64ToBytes, bytesToBase64, encodeUtf8 } from "./base64.ts";

// 与 scripts/password-hash.mjs 必须完全一致：pbkdf2_sha256$迭代次数$盐$哈希。
// Worker 与 Node 22 都提供 WebCrypto，所以这里不引任何运行时私有 API。
async function derive(
  password: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number
): Promise<Uint8Array<ArrayBuffer>> {
  const key = await crypto.subtle.importKey("raw", encodeUtf8(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations, hash: "SHA-256" }, key, 256);
  return new Uint8Array(bits);
}

export async function hashPassword(password: string, iterations: number = DEFAULT_PBKDF2_ITERATIONS): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const derived = await derive(password, salt, iterations);
  return ["pbkdf2_sha256", iterations, bytesToBase64(salt), bytesToBase64(derived)].join("$");
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2_sha256") return false;

  const iterations = Number(parts[1]);
  if (!Number.isInteger(iterations) || iterations < 1000) return false;

  let salt: Uint8Array<ArrayBuffer>;
  let expected: Uint8Array<ArrayBuffer>;
  try {
    salt = base64ToBytes(parts[2]);
    expected = base64ToBytes(parts[3]);
  } catch {
    return false;
  }

  const derived = await derive(password, salt, iterations);
  return timingSafeEqual(derived, expected);
}

// 长度先比一次，再逐字节累积异或差，避免按第一个不同字节提前返回
function timingSafeEqual(left: Uint8Array, right: Uint8Array): boolean {
  if (left.length !== right.length) return false;
  let diff = 0;
  for (let index = 0; index < left.length; index += 1) diff |= left[index] ^ right[index];
  return diff === 0;
}
