// 用本机密钥跑一遍签名与验签，顺便证明改一个字节就过不去
import { readFileSync } from 'node:fs'
import {
  buildLicenseFile,
  canonicalJson,
  deriveKeyId,
  importPrivateKey,
  importPublicKey,
  serializeLicense,
  verifyPayload,
} from '../../../packages/core/src/index.ts'

const read = (file) => readFileSync(new URL(`../data/keys/${file}`, import.meta.url), 'utf8')

const privatePem = read('private.pem')
const publicPem = read('public.pem')

const keyId = await deriveKeyId(publicPem)
console.log('keyId      :', keyId)

const privateKey = await importPrivateKey(privatePem)
const publicKey = await importPublicKey(publicPem)

const payload = {
  id: 'selftest-0001',
  project: 'beehive-license',
  machineId: 'MACHINE-TEST',
  customer: { name: '测试客户' },
  features: ['basic', 'pro'],
  maxUsers: 5,
  maxDevices: 1,
  issuedAt: Date.now(),
  expiresAt: null,
}

const file = await buildLicenseFile({ keyId, payload, privateKey })
console.log(serializeLicense(file))

console.log('原样验签     :', await verifyPayload(publicKey, file.payload, file.signature))

const tampered = { ...file.payload, maxUsers: 6 }
console.log('改一个数值   :', await verifyPayload(publicKey, tampered, file.signature))

const tamperedDeep = { ...file.payload, customer: { ...file.payload.customer, name: '冒名客户' } }
console.log('改嵌套字段   :', await verifyPayload(publicKey, tamperedDeep, file.signature))

const shuffled = {
  issuedAt: payload.issuedAt,
  expiresAt: payload.expiresAt,
  maxDevices: payload.maxDevices,
  maxUsers: payload.maxUsers,
  features: [...payload.features],
  customer: { ...payload.customer },
  machineId: payload.machineId,
  project: payload.project,
  id: payload.id,
}
console.log('序列化一致   :', canonicalJson(payload) === canonicalJson(shuffled))
console.log('打乱字段顺序 :', await verifyPayload(publicKey, shuffled, file.signature))

