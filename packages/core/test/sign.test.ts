import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import test from "node:test";

import { buildLicenseFile, serializeLicense } from "../src/license/build.ts";
import { deriveKeyId, importPrivateKey, importPublicKey, signPayload, verifyPayload } from "../src/license/sign.ts";
import type { LicensePayload } from "../src/license/types.ts";

// 每次跑测试现生成一对密钥，固定写死一份反而要把它带进仓库
const { privateKey: privatePem, publicKey: publicPem } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  publicKeyEncoding: { type: "spki", format: "pem" },
  privateKeyEncoding: { type: "pkcs8", format: "pem" }
});

const otherKeys = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  publicKeyEncoding: { type: "spki", format: "pem" },
  privateKeyEncoding: { type: "pkcs8", format: "pem" }
});

function samplePayload(overrides: Partial<LicensePayload> = {}): LicensePayload {
  return {
    id: "8f0a1b2c-3d4e-5f60-7182-93a4b5c6d7e8",
    project: "demo-app",
    machineId: "DEMO-MACHINE-001",
    customer: { name: "示例科技有限公司", contact: "demo@example.com", note: "演示" },
    features: ["export", "batch"],
    maxUsers: 5,
    maxDevices: null,
    issuedAt: 1767225600000,
    expiresAt: 1798761600000,
    ...overrides
  };
}

test("签名的 payload 能通过验签", async () => {
  const privateKey = await importPrivateKey(privatePem);
  const publicKey = await importPublicKey(publicPem);
  const payload = samplePayload();

  const signature = await signPayload(privateKey, payload);

  assert.equal(await verifyPayload(publicKey, payload, signature), true);
});

test("payload 改一个字段就验不过", async () => {
  const privateKey = await importPrivateKey(privatePem);
  const publicKey = await importPublicKey(publicPem);
  const signature = await signPayload(privateKey, samplePayload());

  const tampered = samplePayload({ maxUsers: 50 });

  assert.equal(await verifyPayload(publicKey, tampered, signature), false);
});

test("换一把公钥验不过", async () => {
  const privateKey = await importPrivateKey(privatePem);
  const publicKey = await importPublicKey(otherKeys.publicKey);
  const payload = samplePayload();

  const signature = await signPayload(privateKey, payload);

  assert.equal(await verifyPayload(publicKey, payload, signature), false);
});

test("签名与 key 顺序无关，字段重排后仍然有效", async () => {
  const privateKey = await importPrivateKey(privatePem);
  const publicKey = await importPublicKey(publicPem);
  const payload = samplePayload();

  const signature = await signPayload(privateKey, payload);

  const reordered: LicensePayload = {
    expiresAt: payload.expiresAt,
    issuedAt: payload.issuedAt,
    maxDevices: payload.maxDevices,
    maxUsers: payload.maxUsers,
    features: payload.features,
    customer: { note: payload.customer.note, contact: payload.customer.contact, name: payload.customer.name },
    machineId: payload.machineId,
    project: payload.project,
    id: payload.id
  };

  assert.equal(await verifyPayload(publicKey, reordered, signature), true);
});

test("过一遍序列化再读回来，签名依旧有效", async () => {
  const privateKey = await importPrivateKey(privatePem);
  const publicKey = await importPublicKey(publicPem);

  const file = await buildLicenseFile({ keyId: await deriveKeyId(publicPem), payload: samplePayload(), privateKey });
  const restored = JSON.parse(serializeLicense(file)) as typeof file;

  assert.equal(restored.v, 2);
  assert.equal(await verifyPayload(publicKey, restored.payload, restored.signature), true);
});

test("序列化文本以换行结尾，缩进两格", async () => {
  const privateKey = await importPrivateKey(privatePem);
  const file = await buildLicenseFile({ keyId: "0123456789abcdef", payload: samplePayload(), privateKey });
  const text = serializeLicense(file);

  assert.match(text, /^\{\n {2}"v": 2,/);
  assert.match(text, /\n$/);
  assert.equal(await verifyPayload(await importPublicKey(publicPem), file.payload, file.signature), true);
});

test("keyId 取公钥摘要前 16 位，同钥稳定、异钥不同", async () => {
  const first = await deriveKeyId(publicPem);
  const second = await deriveKeyId(publicPem);
  const other = await deriveKeyId(otherKeys.publicKey);

  assert.equal(first, second);
  assert.match(first, /^[0-9a-f]{16}$/);
  assert.notEqual(first, other);
});
