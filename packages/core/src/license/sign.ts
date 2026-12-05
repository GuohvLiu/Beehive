import { base64ToBytes, bytesToBase64, encodeUtf8 } from "../auth/base64.ts";
import { canonicalJson } from "./canonical.ts";
import { pemToDer } from "./pem.ts";
import type { LicensePayload } from "./types.ts";

// 与 OpenSSL 的 sha256WithRSAEncryption 等价；哈希在 importKey 时声明，签名时只给名字
const ALGORITHM = "RSASSA-PKCS1-v1_5" as const;
const IMPORT_PARAMS = { name: ALGORITHM, hash: "SHA-256" } as const;

export async function importPrivateKey(pem: string): Promise<CryptoKey> {
  return crypto.subtle.importKey("pkcs8", pemToDer(pem, "PRIVATE KEY"), IMPORT_PARAMS, false, ["sign"]);
}

export async function importPublicKey(pem: string): Promise<CryptoKey> {
  return crypto.subtle.importKey("spki", pemToDer(pem, "PUBLIC KEY"), IMPORT_PARAMS, false, ["verify"]);
}

// 与 scripts/keygen.mjs 同一算法：公钥 SPKI DER 的 SHA-256，取前 16 个十六进制字符
export async function deriveKeyId(publicKeyPem: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", pemToDer(publicKeyPem, "PUBLIC KEY"));

  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("")
    .slice(0, 16);
}

export async function signPayload(key: CryptoKey, payload: LicensePayload): Promise<string> {
  const signature = await crypto.subtle.sign({ name: ALGORITHM }, key, encodeUtf8(canonicalJson(payload)));

  return bytesToBase64(new Uint8Array(signature));
}

export async function verifyPayload(key: CryptoKey, payload: LicensePayload, signature: string): Promise<boolean> {
  return crypto.subtle.verify({ name: ALGORITHM }, key, base64ToBytes(signature), encodeUtf8(canonicalJson(payload)));
}
