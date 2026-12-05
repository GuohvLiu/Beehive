// 清掉本地运行产物，让仓库回到刚 clone 下来的状态
import { existsSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createInterface } from 'node:readline/promises'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

const targets = [
  'apps/api-worker/.wrangler',
  'apps/api-worker/data',
  'apps/api-worker/.dev.vars',
  'apps/web/dist',
]

const present = targets.filter((item) => existsSync(join(root, item)))

if (present.length === 0) {
  console.log('本地已经是干净状态，没有需要清理的内容。')
  process.exit(0)
}

console.log('将删除：')
for (const item of present) console.log(`  ${item}`)
console.log('')

const rl = createInterface({ input: process.stdin, output: process.stdout })
const answer = await rl.question('这一步不可逆，输入 reset 继续：')
rl.close()

if (answer.trim() !== 'reset') {
  console.log('已取消，什么都没删。')
  process.exit(1)
}

for (const item of present) {
  try {
    rmSync(join(root, item), { recursive: true, force: true })
    console.log(`已删除 ${item}`)
  } catch (error) {
    const code = error instanceof Error ? error.code : ''
    console.error(`删不掉 ${item}${code ? `（${code}）` : ''}`)
    if (code === 'EBUSY' || code === 'EPERM') {
      console.error('目录被占用，先停掉 npm run dev:api 再执行一次。')
    }
    process.exit(1)
  }
}

console.log('')
console.log('下一步：npm run setup:local')
