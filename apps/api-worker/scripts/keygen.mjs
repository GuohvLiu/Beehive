// 生成本地开发用的签名密钥对。私钥只落在 data/keys 下，仓库与数据库都不进
import { createHash, createPublicKey, generateKeyPairSync } from 'node:crypto'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const keyDir = join(root, 'data', 'keys')
const privatePath = join(keyDir, 'private.pem')
const publicPath = join(keyDir, 'public.pem')

const force = process.argv.includes('--force')

if (existsSync(privatePath) && !force) {
  console.error(`私钥已存在：${privatePath}`)
  console.error('换掉它会让此前签发的授权全部验签失败，确认要换再加 --force 重跑。')
  process.exit(1)
}

mkdirSync(keyDir, { recursive: true })

// 2048 位 RSA；私钥用 PKCS#8，公钥用 SPKI，都是标准 PEM
const { privateKey, publicKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
})

// keyId 取公钥 SPKI DER 的 SHA-256 前 8 字节。用 DER 不用 PEM，
// 是因为 PEM 里换行风格变了会算出另一个 keyId
const der = createPublicKey(publicKey).export({ type: 'spki', format: 'der' })
const keyId = createHash('sha256').update(der).digest('hex').slice(0, 16)

// 私钥只给属主读写
writeFileSync(privatePath, privateKey, { mode: 0o600 })
writeFileSync(publicPath, publicKey)

const inlineKey = privateKey.trim().replaceAll('\n', '\\n')
const inlinePublic = publicKey.trim().replaceAll('\n', '\\n')

console.log(`私钥：${privatePath}`)
console.log(`公钥：${publicPath}`)
console.log(`keyId：${keyId}`)
console.log('')
// 两行都要，签发时会用私钥签完立刻拿公钥自检，缺一把就报 5202
console.log('把下面两行写进 apps/api-worker/.dev.vars（本地开发用，只做线上部署可以不写）：')
console.log(`LICENSE_PRIVATE_KEY="${inlineKey}"`)
console.log(`LICENSE_PUBLIC_KEY="${inlinePublic}"`)
