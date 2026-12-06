# 蜂巢平台 · Beehive

[![CI](https://github.com/GuohvLiu/beehive/actions/workflows/ci.yml/badge.svg)](https://github.com/GuohvLiu/beehive/actions/workflows/ci.yml)[![License](https://img.shields.io/badge/license-MIT-1f2329.svg)](LICENSE)[![Node](https://img.shields.io/badge/node-%E2%89%A522.12-3c873a.svg)](https://nodejs.org)[![PRs](https://img.shields.io/badge/PRs-welcome-1f2329.svg)](CONTRIBUTING.md)

开源软件授权平台。登记项目，按机器指纹签发 RSA 签名的 `.lic` 授权文件，管理有效期、授权数量、吊销与备份。

前端 Vue 3 + Element Plus，后端 Hono。同一套用例能跑在 Cloudflare Workers（D1）和 Node 22（`node:sqlite`）上，SQL 只写一份，换数据库只换适配器。

中文名「蜂巢平台」，英文标识 Beehive。

![看板概览](docs/images/overview.png)

<details>
<summary>其他界面</summary>

| 项目管理                              | 授权记录                              |
| ------------------------------------- | ------------------------------------- |
| ![项目管理](docs/images/projects.png) | ![授权记录](docs/images/licenses.png) |

| 签发授权                           | 暗色主题                                   |
| ---------------------------------- | ------------------------------------------ |
| ![签发授权](docs/images/issue.png) | ![暗色主题](docs/images/overview-dark.png) |

| 账号管理                              | 审计日志                           |
| ------------------------------------- | ---------------------------------- |
| ![账号管理](docs/images/accounts.png) | ![审计日志](docs/images/audit.png) |

| 运维状态                         |
| -------------------------------- |
| ![运维状态](docs/images/ops.png) |

</details>

## 项目目录

- [基本功能](#基本功能)
- [技术选型](#技术选型)
- [仓库结构](#仓库结构)
- [快速开始](#快速开始)
- [首次使用](#首次使用)
- [验签说明](#验签说明)
- [接入指南](#接入指南)
- [常用命令](#常用命令)
- [环境变量](#环境变量)
- [数据落点](#数据落点)
- [部署云端](#部署云端)
- [部署实操](#部署实操)
- [后端接口](#后端接口)
- [常见问题](#常见问题)
- [开发约定](#开发约定)
- [项目文档](#项目文档)
- [参与贡献](#参与贡献)
- [项目许可](#项目许可)

## 基本功能

- **项目管理**：名称、唯一标识 slug、功能项清单、描述；支持归档与恢复，归档项目不能再签发。
- **授权签发**：绑定项目、机器指纹、客户信息、功能项、授权人数与设备数、有效期。签完先用公钥自检，通过才入库。
- **授权文件**：`.lic` v2，结构 `{ v, keyId, payload, signature }`；payload 明文可读，RSASSA-PKCS1-v1_5 + SHA-256 签名，签名前对 payload 按 key 递归排序，改任意一个字节验签都不过。
- **授权管理**：按状态、项目、关键字筛选，下载原文，吊销并记录理由与时间。
- **时间校准**：一次返回服务器时间、时区、版本，客户端据此算偏差。
- **全量备份**：项目与授权导出成一份 JSON，按 id 覆盖导入，不含账号与密码。
- **登录与会话**：HttpOnly Cookie，令牌摘要存库可吊销；连续登录失败会限流并写审计。
- **账号管理**：账号列表带状态与最近登录，可停用、启用、删除；停用即吊销该账号全部会话。管理员账号只由初始化脚本产生，界面上无法造出第二个管理员。
- **自助改密**：右上角菜单里的「修改密码」，校验旧密码、连当前会话以外全部吊销，改完不用重新登录。
- **审计日志**：登录、账号变动、项目与授权的写入逐条留痕，可按动作筛选、分页翻，只有管理员能看。
- **定时备份**：每天北京时间 02:00 把全量数据写进 R2，保留最近 14 天，也可在运维页点一次「立即备份」。备份失败或超过 36 小时没新备份会在运维页亮红。
- **运维状态**：一页看完版本、数据库连接、数据规模、备份记录与到期提醒。
- **界面**：中英双语、浅色与深色主题、桌面三档响应式、PWA 可安装。
- **防护**：接口与静态资源都下发 CSP、nosniff、禁止嵌入等响应头；全站 `noindex` 不进搜索引擎；`/api/*` 一律不缓存。

## 技术选型

| 层   | 选型                                                                                                |
| ---- | --------------------------------------------------------------------------------------------------- |
| 前端 | Vue 3.5 · TypeScript · Vite · Element Plus · Pinia · vue-router · vue-i18n · LESS · vite-plugin-pwa |
| 后端 | Hono · Cloudflare Workers · wrangler                                                                |
| 数据 | Cloudflare D1（线上）· `node:sqlite`（本地）· 手写 SQL + 仓储层，不用 ORM                           |
| 加密 | WebCrypto：RSA-SHA256 签名、PBKDF2 密码哈希、SHA-256 令牌摘要                                       |
| 工程 | ESLint · Stylelint · Prettier · vue-tsc · npm workspaces                                            |

## 仓库结构

```
beehive/
├─ apps/
│  ├─ web/                前端：页面、布局、组件、状态、语言包、样式
│  └─ api-worker/         Worker 入口：路由、中间件、D1 适配器、迁移与脚本
├─ packages/
│  └─ core/               与运行时无关：领域模型、仓储、用例、签名与密码学
├─ scripts/               本地环境一键搭好与清空
├─ docs/                  架构与决策、发布检查表、界面截图
└─ package.json           npm workspaces 根，命令都从这里进
```

`apps/web` 里按职责分层：`pages` 页面、`layouts` 与 `components/layout` 外壳、`components/ui` 通用控件、`stores` 状态、`api` 接口封装、`locales` 语言包、`assets/styles` 样式底座。

## 快速开始

需要 Node ≥ 22.12（根目录 `.nvmrc` 写的是 22），包管理器用 npm。

```powershell
git clone https://github.com/GuohvLiu/beehive.git
cd beehive
npm install
npm run setup:local
```

### 生成内容

`setup:local` 一气做完四件事，已有的部分会沿用而不是覆盖：

| 步骤                      | 产物                                                   | 位置                         |
| ------------------------- | ------------------------------------------------------ | ---------------------------- |
| 生成 RSA-2048 签名密钥对  | `private.pem`、`public.pem`                            | `apps/api-worker/data/keys/` |
| 写入 Worker 的本地 secret | `.dev.vars`（单行转义的 pem）                          | `apps/api-worker/.dev.vars`  |
| 建表                      | 七张表，`migrations/` 下的 `.sql` 按文件名顺序逐个执行 | 本地 D1 的 SQLite 文件       |
| 建管理员                  | `admin`，密码现场输入、至少 10 位                      | `users` 表                   |

`keyId` 取公钥 SPKI DER 的 SHA-256 前 16 个十六进制字符，写进每一份 `.lic`。换钥对等于换 `keyId`，老授权仍然能用老公钥验，但新授权只能用新公钥——所以密钥要备份。

### 本地启动

两个终端各跑一条，缺一个页面里的接口就 502：

```powershell
npm run dev:api    # Hono，http://127.0.0.1:3100
npm run dev:web    # Vite，http://localhost:5173
```

打开 <http://localhost:5173>，用刚设的账号登录。前端只发 `/api`，开发期由 Vite 转发到 3100，不用配跨域。

`dev:api` 启动前会自动跑 `scripts/check-local.mjs`：检查 `.dev.vars`、两把 pem、本地库里有没有 `sessions` 表。缺哪样就直接告诉你跑哪条命令，不会让你对着一个 500 猜。

### 清理还原

```powershell
npm run reset:local
```

删掉 `.wrangler`、`data`、`.dev.vars`、`dist`，回到刚 clone 的样子，之后重新 `setup:local` 即可。密钥对会重新生成，之前签出的 `.lic` 用新公钥验不过，本地开发无所谓。

## 首次使用

![登录](docs/images/login.png)

1. **登录**：账号是初始化时建的 `admin`，会话 12 小时，过期回登录页。
2. **建项目**：项目管理 → 新建，填名称与唯一标识 slug，功能项是标签输入，敲一个加一个。slug 建好之后只读，它是 `.lic` 里的 `project` 字段。
3. **签发**：签发授权 → 选项目 → 填机器指纹（留空表示不限机器）、客户名称与联系方式、授权人数与设备数、到期日（留空永久）→ 签发。
4. **下载**：授权记录里点「下载」，得到 `项目标识-短id.lic`。签发结果页也有一份就地下载。
5. **吊销**：授权记录里点「吊销」并填理由。吊销是软删除，记录留着，状态变「已吊销」，二次吊销返回 `4094`。
6. **备份**：时间校准页底部的「数据备份」导出整份 JSON（也可直接 `GET /api/backup`），换机器时用 `POST /api/backup` 导回去，按 id 覆盖。
7. **加人**：账号管理 → 创建用户，填账号、密码与角色。管理员只能造非管理员；新账号的密码由你定，交给对方后让他自己在右上角菜单里改。
8. **改自己的密码**：右上角头像 →「修改密码」，旧密码错误报 `4143`，与旧密码相同报 `4144`。
9. **看留痕**：审计日志页按时间倒序列出谁在什么时候动了什么，可按动作筛选。
10. **盯运行**：运维状态页看数据库是否连得上、备份有没有按时跑、哪些授权快到期。

机器指纹由你的客户端自己算，服务端只存字符串、比字符串。它取什么值（主板序列号、网卡 MAC、磁盘 ID 的组合）由客户端决定，长度上限 128 个字符。

## 验签说明

授权文件是明文 JSON，验签只需要公钥。下面这段可以直接放进 Node 客户端：

```js
import { readFileSync } from "node:fs";
import { createPublicKey, verify } from "node:crypto";

// 与发签端一致：按 key 递归排序，数组保持原序
const canonical = (value) => {
  if (Array.isArray(value)) return value.map(canonical);
  if (value === null || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.keys(value)
      .sort()
      .map((key) => [key, canonical(value[key])]),
  );
};

export function readLicense(path, publicKeyPem) {
  const file = JSON.parse(readFileSync(path, "utf8"));
  const payload = Buffer.from(JSON.stringify(canonical(file.payload)), "utf8");
  const signature = Buffer.from(file.signature, "base64");

  if (!verify("sha256", payload, createPublicKey(publicKeyPem), signature)) {
    throw new Error("授权文件校验失败，可能被修改过");
  }

  const now = Date.now();
  if (file.payload.expiresAt && now > file.payload.expiresAt) {
    throw new Error("授权已过期");
  }

  return file.payload;
}
```

`payload` 里可用的字段：`id`、`project`、`machineId`（空串表示不限）、`customer`、`features`、`maxUsers` / `maxDevices`（`null` 表示不限）、`issuedAt`、`expiresAt`（`null` 表示永久）。

浏览器里验签用 `crypto.subtle.verify('RSASSA-PKCS1-v1_5', ...)`，参数与 `packages/core/src/license/sign.ts` 一致。`apps/api-worker/scripts/license-selftest.mjs` 是同一套算法的自检脚本，改格式前后都该跑一遍。

## 接入指南

面向把自家软件接进蜂巢平台的开发者：怎么划分模块、代码在哪拦、哪些做法会留窟窿。

### 三个对象

- **项目**：一个软件产品。`slug` 写进授权的 `payload.project`，客户端据此确认这份授权是不是发给自己的。
- **模块**：产品里能单独售卖的功能单元，存成字符串写在 `projects.features_json`。
- **授权**：一个客户、一台机器、一组模块、一个期限，签成 `.lic`。

顺序是先定模块、再开发、最后按客户签发。反过来做（先签发再补功能）会让授权里出现客户端不认识的模块。

### 模块标识

- 小写、点号分层：`report`、`report.export`、`sync.cloud`。
- 按能力划分，不按界面划分：`report.export` 比 `button-in-report-top-right` 稳。
- 签出去之后不改名。改名等于老客户授权里那个 key 没人读，功能会静默消失，也不报错。
- 客户端里放一份常量表，后台登记项目时照抄同一份。两边没有自动同步，靠人对齐。

```ts
export const FEATURES = {
  report: 'report',
  reportExport: 'report.export',
  syncCloud: 'sync.cloud',
} as const
```

### 拦截位置

三层都要有，缺一层就白做：

1. **启动**：验签，再查 `project` 是不是自己、`machineId` 是否匹配、`expiresAt` 有没有过。失败进受限模式，只留授权页和关于页，不要直接崩。
2. **模块**：没买的模块不注册路由、不进菜单。
3. **接口**：每个受控接口自己再判一次。前端按钮藏了而接口没挡，等于没做。

```ts
const can = (key: string) => lic.features.includes(key)

if (can(FEATURES.report)) app.use('/report', reportRouter)
if (can(FEATURES.reportExport)) app.get('/report/export', exportHandler)
```

### 字段归属

| 字段         | 含义                        | 执行方                     |
| ------------ | --------------------------- | -------------------------- |
| `project`    | 项目标识                    | 客户端比对，不匹配拒绝启动 |
| `machineId`  | 机器指纹，空串表示不限机器  | 客户端采集并比对           |
| `features`   | 买到的模块                  | 客户端按 key 装配功能      |
| `maxUsers`   | 并发用户数，`null` 表示不限 | 客户端计数，服务端不替你拦 |
| `maxDevices` | 装机数，`null` 表示不限     | 客户端上报，后台只做展示   |
| `expiresAt`  | 到期时间，`null` 表示永久   | 客户端按时间判，服务端不管 |

蜂巢平台只负责登记、签发、留痕，不参与运行期执法。上面每一行的"客户端"都是你自己的代码。

### 注意事项

- 授权文件是明文，签名只保证没被改过。别把算法参数、密钥、客户敏感信息塞进 `customer`。
- 别只做视觉禁用。按钮去掉、菜单隐藏都只是减少误操作，判定必须落在接口或核心逻辑上。
- 机器指纹要稳。用主板序列号 + 磁盘 ID 这类不容易变的组合，网卡 MAC 单独用会在换网卡或虚拟机迁移时误伤；采集失败时给一个可解释的兜底，不要留空串（空串语义是"不限机器"）。
- 小心时钟回拨。`expiresAt` 用系统时间比对，用户改表就能续命；能联网的产品每次启动取一次服务端时间（`GET /api/time`），离线产品记录上次运行时间，只允许单调前进。
- 离线吊销不存在。后台点吊销只影响新装和联网校验，客户手里的副本不会消失。要控得住就把有效期签短，比如三个月一换。
- 一个产品一个项目。把两个产品塞进同一个 `slug`，`features` 很快会混成一锅，吊销和续期也会互相牵连。
- 换密钥等于全部旧授权作废。生产密钥长期保存并备份，别在线上机器上跑 `setup:local`。
- 升级格式要兼容。新增字段可以，删除或改义要让客户端能读旧版本，否则老客户的 `.lic` 会在升级后失效。

### 签发变更

1. 项目登记里把模块清单填进功能标签，和客户端常量表对齐。
2. 客户报机器指纹，签发时勾选他买的模块，填有效期、并发用户数、设备数。
3. 下载 `.lic` 交付，系统里留一条签发记录。
4. 加模块、续期都是重签一份，旧记录不动，方便对账。
5. 客户停止合作再吊销，填写原因，审计里能查到是谁在什么时候吊销的。

### 验收清单

拿自己的产品过一遍，五条都过才算接好：

- 没有 `.lic` 启动：进受限模式，不崩、不报错弹窗。
- 机器指纹不符：拒绝，并提示换机需要重新签发。
- 把 `expiresAt` 改成昨天：按过期处理。
- 手动改 `features` 里的一个字符：验签失败，内容被拦下。
- 只买了一个模块：其余模块的入口和接口都不可达。

## 常用命令

根目录（workspaces 入口）：

| 命令                  | 作用                                                             |
| --------------------- | ---------------------------------------------------------------- |
| `npm install`         | 装全部 workspace 依赖                                            |
| `npm run setup:local` | 生成密钥、`.dev.vars`、建表、建管理员                            |
| `npm run reset:local` | 清掉本地运行产物，回到刚 clone 的状态                            |
| `npm run dev:api`     | 起后端（3100），起前先跑本地环境检查                             |
| `npm run dev:web`     | 起前端（5173）                                                   |
| `npm run build:web`   | 类型检查 + 打包，产物在 `apps/web/dist`                          |
| `npm run typecheck`   | 三个 workspace 全量类型检查                                      |
| `npm test`            | 跑 `packages/core` 的单元测试                                    |
| `npm run check`       | 类型检查 + ESLint + Stylelint + Prettier，提交前必跑（不含单测） |

> 以下命令是新人视角，`setup:local` 会生成新的密钥对，之前签发的 `.lic` 因为公钥变了全部失效：
>
> ```
> npm run reset:local      # 会让你输入 reset 确认，删上面五项
> npm run setup:local      # 重新生成密钥、跑迁移、让你设 admin 密码（至少 10 位）
> ```

前端（`apps/web`，可用 `-w @beehive/web` 从根调用）：

| 命令                                  | 作用                            |
| ------------------------------------- | ------------------------------- |
| `npm run lint` / `lint:fix`           | ESLint，零警告才算过            |
| `npm run stylelint` / `stylelint:fix` | 校验 `.vue` 与 `.less` 里的样式 |
| `npm run format` / `format:check`     | Prettier 写入 / 只校验          |
| `npm run preview`                     | 预览打包产物（4173）            |

后端与运维脚本（`apps/api-worker`）：

| 命令                                              | 作用                                       |
| ------------------------------------------------- | ------------------------------------------ |
| `npm run dev`                                     | `wrangler dev --port 3100`                 |
| `npm run deploy`                                  | `wrangler deploy`，上 Cloudflare           |
| `node scripts/keygen.mjs [--force]`               | 生成密钥对，写 `data/keys`，打印 `keyId`   |
| `node scripts/seed-admin.mjs <用户名> <密码>`     | 打印建号 SQL，交给 `wrangler d1 execute`   |
| `node scripts/set-password.mjs <用户名> <新密码>` | 打印改密 SQL                               |
| `node scripts/license-selftest.mjs`               | 用本机密钥跑签名与验签，验证改一字节即失败 |
| `node scripts/check-local.mjs`                    | 检查本地环境是否齐备（`dev:api` 自动调用） |

数据库操作统一走 wrangler，本地加 `--local`，线上加 `--remote`：

```powershell
cd apps/api-worker
npx wrangler d1 execute beehive --local --file=migrations/0001_init.sql
npx wrangler d1 execute beehive --local --file=migrations/0002_ops.sql
npx wrangler d1 execute beehive --local --command "SELECT username, role, status FROM users"
```

## 环境变量

Worker 侧，写在 `apps/api-worker/wrangler.jsonc` 的 `vars`：

| 变量                    | 说明                                                                                          |
| ----------------------- | --------------------------------------------------------------------------------------------- |
| `DB_DRIVER`             | 固定 `d1`，Worker 入口只认 D1，配错启动即失败                                                 |
| `APP_ORIGIN`            | 前端地址，本地 `http://localhost:5173`，线上换成正式域名                                      |
| `SESSION_TTL_HOURS`     | 会话有效期，默认 12                                                                           |
| `BACKUP_RETENTION_DAYS` | 备份保留天数，默认 14，上限 90                                                                |
| `ALERT_WEBHOOK_URL`     | 可选。备份失败时往这个地址 POST `{ "text": "..." }`，钉钉、飞书、Slack 的机器人地址都能直接收 |
| `HEALTHCHECK_PING_URL`  | 可选。定时任务成功后 ping 一次，给外部监控做「心跳没来就报警」                                |

Secret，线上用 `npx wrangler secret put` 写入，本地写在 `.dev.vars`（已在 `.gitignore` 里）：

| 变量                  | 说明                             |
| --------------------- | -------------------------------- |
| `LICENSE_PRIVATE_KEY` | 授权签名私钥，只有它必须保密     |
| `LICENSE_PUBLIC_KEY`  | 对应公钥，签发自检与客户端验签用 |

D1 绑定是 `DB`（`D1Database` 类型），本地开发用占位 `database_id`，wrangler 会把库落到 `.wrangler/` 下，上线前换成真实的。备份落在 R2 绑定 `BACKUP_BUCKET` 上，本地由 wrangler 模拟，线上要自己建桶。

用户密码永远不进环境变量。环境变量是部署期配置，用户密码是运行期数据，混在一起会让改密、停用、多用户全部失效。

## 数据落点

本地数据库就是一个普通 SQLite 文件：

```
apps/api-worker/.wrangler/state/v3/d1/miniflare-D1DatabaseObject/<hash>.sqlite
```

删掉整个 `.wrangler` 等于清空本地库，下次 `wrangler dev` 会重新建一个空库——空库没有表，页面会报 `no such table`，跑一遍 `setup:local` 补回来。

密码进库前变成 `pbkdf2_sha256$迭代次数$盐base64$哈希base64` 四段字符串，迭代次数随串保存，调高策略不影响老账号；明文不落盘、不进日志。

## 部署云端

线上是单个 Worker 同时发静态资源和 `/api`，同源、无跨域、Cookie 不用额外配置。

1. `npx wrangler d1 create beehive`，把返回的 `database_id` 写进 `wrangler.jsonc`
2. `npx wrangler r2 bucket create beehive-backups` 建备份桶，名字与 `r2_buckets` 里的 `bucket_name` 一致
3. `npx wrangler d1 execute beehive --remote --file=migrations/0001_init.sql`，再跑 `0002_ops.sql`，云端建表
4. 用 `apps/api-worker/scripts/seed-admin.mjs` 生成建号 SQL，`--remote` 执行一次
5. `npx wrangler secret put LICENSE_PRIVATE_KEY` 与 `LICENSE_PUBLIC_KEY` 写入密钥对
6. `APP_ORIGIN` 改成正式域名，补上 `assets`（指向 `apps/web/dist`）与 `routes`，`npm run build:web` 后 `npx wrangler deploy`

定时备份靠 `wrangler.jsonc` 里的 `triggers.crons: ["0 18 * * *"]`，UTC 18:00 即北京时间 02:00，部署后自动生效，不用额外开 Cron Trigger。

改密码走 `apps/api-worker/scripts/set-password.mjs`，它只打印 SQL，真正执行的是 `wrangler d1 execute`，所以本地和线上是同一套流程，只是 `--local` 与 `--remote` 的区别。日常改密不必动命令行，登录后在右上角菜单里改。

安全响应头不用额外配置：静态资源那套随 `apps/web/public/_headers` 一起被构建到 `dist`，接口那套在 Worker 的 `securityHeaders` 中间件里。`robots.txt` 也是全站 Disallow，Build 产物里已经带上。

## 部署实操

上一节是顺序概览，这一节是逐条命令，从空账号走到线上可用。除特别说明外，命令都在 `apps/api-worker` 目录下执行，Windows 用 PowerShell。

### 前置准备

- Cloudflare 账号已登录：`npx wrangler whoami` 能看到账号名与 Account ID
- R2 已在控制台开通：Dashboard → R2 → 开通，需要绑支付方式，免费额度每月 10 GB，正常用量不产生费用
- 要绑自有域名，先把域名托管到同一个账号

### 建库建桶

```powershell
npx wrangler d1 create beehive
npx wrangler r2 bucket create beehive-backups
```

第一条会打印 `database_id`，填进 `wrangler.jsonc` 的 `d1_databases[0].database_id`，替换那串全零占位。桶名必须和 `r2_buckets` 里的 `bucket_name` 一致，写错定时备份会一直失败。

验收：`npx wrangler d1 list` 有 `beehive`，`npx wrangler r2 bucket list` 有 `beehive-backups`。

### 生成密钥

```powershell
node scripts/keygen.mjs
```

打印私钥路径、公钥路径和 `keyId`。私钥立刻复制到仓库外两处保存（密码管理器 + 离线备份），`keyId` 记下来，客户侧排查问题时对得上号。

线上 Secret 必须与这对密钥完全一致，否则本地签的授权线上验不过，线上签的客户也验不过。密钥丢了不用重新部署，但要重签所有授权。

### 云端建表

```powershell
npx wrangler d1 execute beehive --remote --file=migrations/0001_init.sql
npx wrangler d1 execute beehive --remote --file=migrations/0002_ops.sql
npx wrangler d1 execute beehive --remote --command "SELECT group_concat(name, ',') AS tables FROM sqlite_master WHERE type='table'"
```

验收：表名里有 `users`、`sessions`、`projects`、`licenses`、`login_attempts`、`audit_logs`、`backup_runs` 七张。`_cf_KV` 是平台自带的，不算在内。

### 建立账号

```powershell
node scripts/seed-admin.mjs admin '至少十位的密码' > data/seed-admin.sql
npx wrangler d1 execute beehive --remote --file=data/seed-admin.sql
Remove-Item data/seed-admin.sql
npx wrangler d1 execute beehive --remote --command "SELECT username, role, status FROM users"
```

验收：一行 `admin | admin | active`。`seed-admin.sql` 里是密码哈希，跑完就删，别留在磁盘上。密码用单引号包住，里面有 `$` 也不会被 PowerShell 展开。

### 写入密钥

```powershell
node -e "const fs=require('fs');process.stdout.write(fs.readFileSync('data/keys/private.pem','utf8').trim().replaceAll('\n','\\n'))"
npx wrangler secret put LICENSE_PRIVATE_KEY
```

上一条打印的是折成一行的私钥，整行复制，粘到 `Enter a secret value:` 后面回车。`LICENSE_PUBLIC_KEY` 换成 `public.pem` 同样走一遍。

第一次写 Secret 时云端还没有这个 Worker，wrangler 会问是否创建，选 `y`。它建的是同名空壳，部署时会被真实代码整个覆盖。

验收：`npx wrangler secret list` 两个名字都在；只有名字，值取不回来，这也正是它比 `vars` 安全的地方。

### 配置部署

`wrangler.jsonc` 要补三处：真实的 `database_id`、静态资源、线上来源。

```jsonc
"assets": {
  "directory": "../web/dist",
  "not_found_handling": "single-page-application",
  "run_worker_first": ["/api/*"]
},
"vars": {
  "DB_DRIVER": "d1",
  "APP_ORIGIN": "https://你的域名",
  "SESSION_TTL_HOURS": "12",
  "BACKUP_RETENTION_DAYS": "14"
}
```

`assets` 让 Worker 直接发前端产物，`/api/*` 才进 Hono；不写 `run_worker_first` 的话静态资源优先，`/api` 会被 404 吞掉。`APP_ORIGIN` 是 Cookie 的同源判据，必须和用户实际访问的地址一字不差。

```powershell
cd F:\CodingMan\Beehive
npm run build:web
cd apps/api-worker
npx wrangler deploy
```

验收：`npx wrangler deployments list` 有这次记录，Worker 默认域名打开是登录页，`/api/health` 返回 `"db":"up"`。

### 绑定域名

控制台 → Workers & Pages → `beehive-api` → Settings → Domains & Routes → Add → Custom domain，填自己的域名。域名在同一账号下会自动加 DNS 记录并签证书，一两分钟生效。

验收：`https://你的域名/api/health` 返回 JSON，页面登录成功，DevTools 的 Cookies 里有会话 Cookie。

### 备份验证

cron 随 `triggers.crons` 一起生效，不用单独开。想立刻确认：

- 控制台 → Worker → Triggers，Cron Triggers 里能看到 `0 18 * * *`
- 运维页点「立即备份」，或等北京时间 02:00
- `npx wrangler d1 execute beehive --remote --command "SELECT status, size, created_at FROM backup_runs ORDER BY created_at DESC LIMIT 3"`
- R2 桶里出现当天的 JSON

### 常见报错

- `no such table`：迁移没跑，或者漏了 `--remote` 跑到了本地库
- `5202 密钥不匹配`：Secret 里的公私钥不是一对，两把一起重写
- 部署提示 `binding ... duplicate`：`r2_buckets` 里同一个桶写了两遍，只留 `BACKUP_BUCKET` 那条
- 页面 404 但 `/api/health` 正常：`assets.directory` 路径不对，或者忘了先 `npm run build:web`
- 登录成功却立刻掉线：`APP_ORIGIN` 和实际访问域名不一致，Cookie 被 SameSite 拦下
- 备份一直失败但站点正常：桶没建或名字不符，`backup_runs` 里会有 `status = fail` 的记录

## 后端接口

| 路径                                       | 说明                                     |
| ------------------------------------------ | ---------------------------------------- |
| `GET /api/health`                          | 探活，带数据库状态                       |
| `POST /api/auth/login`                     | 登录，下发 HttpOnly Cookie               |
| `GET /api/auth/me`                         | 当前身份                                 |
| `POST /api/auth/logout`                    | 登出并吊销会话                           |
| `GET·POST /api/projects`                   | 项目列表与新建                           |
| `PUT·DELETE /api/projects/:id`             | 改与删                                   |
| `POST /api/projects/:id/archive` `restore` | 归档与恢复                               |
| `GET·POST /api/licenses`                   | 授权列表与签发                           |
| `GET /api/licenses/:id/content`            | 下载 `.lic` 原文                         |
| `POST /api/licenses/:id/revoke`            | 吊销                                     |
| `GET /api/time`                            | 服务器时间，公开                         |
| `GET·POST /api/backup`                     | 导出与导入，仅管理员                     |
| `GET /api/audit-logs`                      | 审计日志分页与动作筛选，仅管理员         |
| `GET /api/ops/status`                      | 服务、数据规模、备份与到期提醒，仅管理员 |
| `POST /api/ops/backup`                     | 立刻跑一次备份，仅管理员                 |
| `POST /api/auth/password`                  | 改自己的密码                             |
| `GET·POST /api/users`                      | 账号列表与新建，仅管理员                 |
| `POST /api/users/:id/status`               | 停用与启用，仅管理员                     |
| `DELETE /api/users/:id`                    | 删除账号，仅管理员                       |

响应统一信封 `{ code, message, data }`，**只有 `code === 0` 才算成功**。错误码是数字段：`40xx` 参数与状态冲突、`41xx` 授权、备份与账号校验、`4290` 限流、`50xx` 服务端、`51xx` 数据库、`52xx` 密钥。码表在 `apps/api-worker/src/lib/envelope.ts` 与 `apps/web/src/api/client.ts` 各有一份，加码时两边一起改。

## 常见问题

**页面报 `no such table: sessions`**
本地库是空的。`npm run setup:local` 会把表补上；如果刚跑过 `reset:local`，跑一次 `setup:local` 就行。

**`dev:api` 起不来，提示缺文件**
这就是 `check-local.mjs` 在拦你，它会把缺的那一项和该跑的命令都打出来。常见是 `.dev.vars` 或 `data/keys` 被 `reset:local` 清了。

**签发报 `5202`（密钥不匹配）**
私钥和公钥不是一对，通常是只换了其中一个。本地重跑 `setup:local`（已有密钥会沿用，需要换就删掉 `data/keys` 再跑），线上重新 `wrangler secret put` 两把都写。

**二次吊销报 `4094`**
同一份授权只能吊销一次，记录里已经有吊销时间。

**页面接口 502**
后端没起。两个进程都要开着，`dev:web` 只是把 `/api` 代理到 3100。

**语言和主题的选择存在哪**
`localStorage` 的 `beehive:locale` 与 `beehive:theme`，不跟账号走，换浏览器要重选。

**代码公开了，别人能看到我的授权数据吗**
看不到。数据只在 D1，仓库里没有库文件、没有账号、没有密码；部署出去的站点未登录只给一张登录页，未登录访问任何 `/api` 都回 `4011`。

**重新部署会丢数据吗**
不会。`wrangler deploy` 只换代码，D1 与 R2 是独立资源，库和备份都还在；只有执行迁移时才动表结构，且迁移都是加表不改旧表。

**只有一个管理员，日常怎么加人**
账号管理页创建非管理员账号，管理员只能由初始化脚本产生。想让某人做管理员，只能在库里改 `role`，界面上留不出这个口子。

## 开发约定

- 样式只走 `assets/styles/token.less` 里的 `--bh-*` 变量，组件里不写死颜色、圆角、字号。
- `.vue` 的样式块按 CSS 语法写，不写 LESS 专有语法，否则 Stylelint 的 postcss-html 解析会失败。
- 文案全部走 i18n，`zh-CN` 与 `en-US` 两份词条保持对称，不在模板里硬编码中文。
- 改动先看 `docs/architecture.md` 的设计决策，决策有变先改文档再改代码。

## 项目文档

- [`docs/architecture.md`](docs/architecture.md)：运行形态、设计决策、数据模型、样式体系
- [`docs/release-checklist.md`](docs/release-checklist.md)：公开与发版前的阻断项清单
- [`CHANGELOG.md`](CHANGELOG.md)：版本变更

## 参与贡献

提 PR 之前看一遍 [CONTRIBUTING.md](CONTRIBUTING.md)，里面有代码约定与验证要求。参与即表示接受 [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)。安全问题不要开公开 Issue，走 [SECURITY.md](SECURITY.md) 里的私密通道。

## 项目许可

[MIT](LICENSE) © 2026 GuohvLiu
