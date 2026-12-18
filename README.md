# 蜂巢授权平台 · Beehive

[![CI](https://github.com/GuohvLiu/beehive/actions/workflows/ci.yml/badge.svg)](https://github.com/GuohvLiu/beehive/actions/workflows/ci.yml)[![License](https://img.shields.io/badge/license-MIT-1f2329.svg)](LICENSE)[![Node](https://img.shields.io/badge/node-%E2%89%A522.12-3c873a.svg)](https://nodejs.org)[![PRs](https://img.shields.io/badge/PRs-welcome-1f2329.svg)](CONTRIBUTING.md)

开源软件授权平台。登记项目，按机器指纹签发 RSA 签名的 `.lic` 授权文件，管理有效期、授权数量、吊销与备份。

前端 Vue 3 + Element Plus，后端 Hono。同一套用例能跑在 Cloudflare Workers（D1）和 Node 22（`node:sqlite`）上，SQL 只写一份，换数据库只换适配器。

中文名「蜂巢授权平台」，英文标识 Beehive。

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
- [部署导览](#部署导览)
- [自动发布](#自动发布)
- [全新部署](#全新部署)
- [密钥备份](#密钥备份)
- [重置重来](#重置重来)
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

仓库里的 `apps/api-worker/wrangler.example.jsonc` 是部署模板，里面全是占位值。真正的 `wrangler.jsonc` 带自己的库 id、域名与路由，被 `.gitignore` 排除，只在本地存在。两者只差这几行，其余（入口、兼容日期、静态资源、定时任务、变量名）完全一致。

## 快速开始

先对号入座。这一节解决"从哪看起"，四条路各走各的，不用从头读到尾：

| 你想做的事                       | 从哪进                                                  | 大概花多久     |
| -------------------------------- | ------------------------------------------------------- | -------------- |
| 先在本机跑起来，看界面和流程     | 本节，四条命令                                          | 10 分钟        |
| 部署成自己的线上服务             | [部署导览](#部署导览) → [全新部署](#全新部署)            | 40 分钟        |
| 已部署过，清数据或推倒重来       | [重置重来](#重置重来)                                    | 10 分钟        |
| 把授权接进自己的软件             | [接入指南](#接入指南)                                    | 看产品复杂度   |
| 只想调接口                       | [后端接口](#后端接口)                                    | 10 分钟        |
| 想给密钥留一份底，怕丢           | [密钥备份](#密钥备份)（可选，不做也能正常用）            | 10 分钟        |

线上部署这一步里，**D1 与 Worker 是分开做的**：D1 落在「建库建表」与「建立存储」，Worker 落在「构建部署」。库先建好、表先建出来，Worker 才连得上，顺序不能反。

需要 Node ≥ 22.12（根目录 `.nvmrc` 写的是 22），包管理器用 npm。Windows 用 PowerShell，macOS 与 Linux 把 `Copy-Item` 换成 `cp`。

### 本地体验

```powershell
git clone https://github.com/GuohvLiu/beehive.git
cd beehive
npm install
Copy-Item apps/api-worker/wrangler.example.jsonc apps/api-worker/wrangler.jsonc
npm run setup:local
```

`setup:local` 会问一次管理员密码，跑完就能登录。下面三小节依次说明：生成了什么、怎么起服务、怎么清回去。中间那条复制命令为什么不能省，写在 [复制配置](#复制配置)，部署时同样要用到它。

克隆卡在 `Receiving objects`、或者报 `RPC failed`、`early EOF`，是网络到 GitHub 不通，跟仓库本身没关系。三个办法挑一个：换个网络；只给这一次 clone 挂本地代理（`git -c http.proxy=http://127.0.0.1:7890 -c https.proxy=http://127.0.0.1:7890 clone …`，端口换成自己代理客户端的）；或者到仓库页面点 Code → Download ZIP，解压后照样能按下面几步跑，只是之后没法 `git pull` 拿更新。

### 生成内容

`setup:local` 一气做完四件事，已有的部分会沿用而不是覆盖：

| 步骤                      | 产物                                                   | 位置                         |
| ------------------------- | ------------------------------------------------------ | ---------------------------- |
| 生成 RSA-2048 签名密钥对  | `private.pem`、`public.pem`                            | `apps/api-worker/data/keys/` |
| 写入 Worker 的本地 secret | `.dev.vars`（单行转义的 pem）                          | `apps/api-worker/.dev.vars`  |
| 建表                      | 七张表，`migrations/` 下的 `.sql` 按文件名顺序逐个执行 | 本地 D1 的 SQLite 文件       |
| 建管理员                  | `admin`，密码现场输入、至少 10 位                      | `users` 表                   |

`keyId` 取公钥 SPKI DER 的 SHA-256 前 16 个十六进制字符，写进每一份 `.lic`。换钥对等于换 `keyId`，老授权仍然能用老公钥验，但新授权只能用新公钥——所以密钥要备份。

本机要记的几样东西（管理员账号、库 id、`keyId`）可以写进根目录 `.env`，模板见 `.env.example`。这个文件被 `.gitignore` 忽略，不会上传，也没有任何程序读它——它是给人看的备忘录，不是运行期配置。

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

`wrangler.jsonc` 不在删除清单里，本地配置会留着，再跑一遍不用重新复制。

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

面向把自家软件接进蜂巢授权平台的开发者：怎么划分模块、代码在哪拦、哪些做法会留窟窿。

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

蜂巢授权平台只负责登记、签发、留痕，不参与运行期执法。上面每一行的"客户端"都是你自己的代码。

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
| `npm run reset:local` | 清掉本地运行产物，回到刚 clone 的状态（不动 `wrangler.jsonc`）   |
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

| 命令                                              | 作用                                     |
| ------------------------------------------------- | ---------------------------------------- |
| `npm run dev`                                     | `wrangler dev --port 3100`               |
| `npm run deploy`                                  | 等于 `npx wrangler deploy`，上 Cloudflare |
| `node scripts/keygen.mjs [--force]`               | 生成密钥对，写 `data/keys`，打印 `keyId` |
| `node scripts/seed-admin.mjs <用户名> <密码>`     | 打印建号 SQL，交给 `wrangler d1 execute` |
| `node scripts/set-password.mjs <用户名> <新密码>` | 打印改密 SQL                             |
| `node scripts/license-selftest.mjs`               | 用本机密钥跑签名与验签，验证改一字节即失败 |
| `node scripts/check-local.mjs`                    | 检查本地环境是否齐备（`dev:api` 自动调用） |

数据库操作统一走 wrangler，本地加 `--local`，线上加 `--remote`。所有 wrangler 命令都读当前目录的 `wrangler.jsonc`，所以先 `cd apps/api-worker`：

```powershell
cd apps/api-worker
npx wrangler d1 execute beehive --local --file=migrations/0001_init.sql
npx wrangler d1 execute beehive --local --file=migrations/0002_ops.sql
npx wrangler d1 execute beehive --local --command "SELECT username, role, status FROM users"
```

## 环境变量

Worker 侧，写在 `apps/api-worker/wrangler.jsonc` 的 `vars`（仓库里对应的是 `wrangler.example.jsonc` 模板）：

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

根目录的 `.env.example` 是给自己看的备忘录模板，复制成 `.env` 再填。它不进仓库，程序也不读，只放账号、库 id、`keyId` 这类容易忘的东西。要不要把私钥也抄一份进去纯属个人选择，做法与丢了之后怎么还原都写在 [密钥备份](#密钥备份)，不做也不影响签发。

用户密码永远不进环境变量。环境变量是部署期配置，用户密码是运行期数据，混在一起会让改密、停用、多用户全部失效。

## 数据落点

本地数据库就是一个普通 SQLite 文件：

```
apps/api-worker/.wrangler/state/v3/d1/miniflare-D1DatabaseObject/<hash>.sqlite
```

删掉整个 `.wrangler` 等于清空本地库，下次 `wrangler dev` 会重新建一个空库——空库没有表，页面会报 `no such table`，跑一遍 `setup:local` 补回来。

密码进库前变成 `pbkdf2_sha256$迭代次数$盐base64$哈希base64` 四段字符串，迭代次数随串保存，调高策略不影响老账号；明文不落盘、不进日志。

## 部署导览

线上是单个 Worker 同时发静态资源和 `/api`，同源、无跨域、Cookie 不用额外配置。整站只有三件东西：一个 Worker、一个 D1 库、一个 R2 桶，再加两条 Secret。

### 两条路线

先看自己属于哪一种，别混着走：

| 你的状态                               | 走哪一节              | 结果                                        |
| -------------------------------------- | --------------------- | ------------------------------------------- |
| 第一次部署，Cloudflare 里还没有这个站   | [全新部署](#全新部署) | 新建 Worker、D1、R2 桶、两条 Secret         |
| 已经部署过，想清数据或推倒重来         | [重置重来](#重置重来) | 清空库、换库，或删光资源重新走一遍          |

第一次上手按这个顺序读，每一步都是上一步的前提：

1. [复制配置](#复制配置)：把模板复制成自己的 `wrangler.jsonc`
2. [建库建表](#建库建表)：创建 D1 并把 id 填回配置，然后建七张表
3. [建立存储](#建立存储)：创建 R2 桶，备份才落得下
4. [生成密钥](#生成密钥)：本地生成签发身份，记下 `keyId`
5. [建立账号](#建立账号)：写进第一个管理员
6. [写入密钥](#写入密钥)：把两把 pem 写进 Worker Secret
7. [构建部署](#构建部署)：构建前端、发布 Worker
8. [绑定域名](#绑定域名)：换成自己的域名，`APP_ORIGIN` 同步改
9. [上线验收](#上线验收)：按清单逐条打勾
10. [备份验证](#备份验证)：确认定时备份真的在跑

D1 和 Worker 是两件独立的事：**D1 先建好并建表，Worker 才连得上**；Worker 只是代码，删掉重建不影响库里的数据。反过来说，库删了，Worker 还活着也没用，页面会一路报错。

### 免费额度

这套东西在免费额度里跑得开，前提是别升级计划。Cloudflare 免费额度用超之后的行为，两种产品完全相反：

| 资源          | 免费上限                       | 到量之后                                   |
| ------------- | ------------------------------ | ------------------------------------------ |
| Worker 请求   | 10 万次 / 天                   | 直接返回错误，站点停摆到次日 0 点（UTC）   |
| D1 行读       | 500 万行 / 天                  | 查询报错，UTC 零点重置，数据不受影响       |
| D1 行写       | 10 万行 / 天                   | 同上，写不进去                             |
| D1 存储       | 5 GB（账号内所有库合计）       | 不能再插入、建表、建索引                   |
| R2 存储       | 10 GB-月                       | 按量计费，没有熔断                         |
| R2 操作       | A 类 100 万、B 类 1000 万 / 月 | 按量计费                                   |

所以有两条结论：

- **Workers Free 计划是一道硬闸。** D1 从 2026 年 9 月起对免费计划强制日限额：读到量或写到量，查询直接失败并给你发邮件，不会自动升级、不会自动扣费。Worker 请求到 10 万次/天同样直接停。只要不主动升级到 Workers Paid，就不存在"用超了突然收钱"的路径。
- **R2 是免费额度 + 超额计费，没有硬停。** 它需要绑支付方式才能开通，超了按量算。好在这套系统的备份一天一份、每份几十 KB、只留 14 天，离 10 GB 差着好几个数量级，正常用不会产生费用。

如果哪天升到 Workers Paid，超额部分按量计费，这时候可以给自己加一道闸：Billing → Spend limits，给 **Workers 与 Durable Objects** 填一个消费上限，到阈值后 Cloudflare 直接拒绝新的 Worker 调用（访问者看到 `1103`），静态资源照常返回，下个账期自动恢复；也可以只留邮件告警、不阻断。注意这个开关目前只覆盖 Workers 与 Durable Objects，**D1 与 R2 还不在范围内**，它们的超额只能靠定期看用量来控。

留在免费计划本身就是硬停，用不到上面的开关。真要更保险，还可以做自建护栏（要改代码，属于可选增强）：在 Worker 里按天计数，超过自定阈值直接返回 `4290` 并写审计；或者把运维页的备份状态接进外部监控。现阶段不做也安全。

### 密钥存续

私钥只有两个地方会有：本地 `apps/api-worker/data/keys/private.pem`，和线上 Worker 的 `LICENSE_PRIVATE_KEY` Secret。**数据库里没有**；根目录 `.env` 默认也不放，要放只是明文备份，程序不会读。

于是"本地私钥丢了、但有 `.env` 和云端数据库，能不能找回"的答案是：**找不回来**。

- `.env` 存的是账号、密码、库 id、`keyId`，都是标识，不是密钥本身；
- D1 里只有项目、授权、审计这些业务记录，签名是用 Secret 现算的，私钥不落库；
- Cloudflare 的 Secret 只写不可读，`wrangler secret list` 只给名字，页面和 API 都取不回值。

还有一线余地：只要那个 Worker 还在跑、Secret 没被动过，**线上仍然能正常签发**，客户端验签也不受影响，业务不断。要抢救成文件，只能临时加一个仅管理员可调用的导出接口把 pem 打出来，导出完立刻删掉接口再部署一次——这是应急手段，别长期留着。

真正取不回来的情况（Worker 删了、Secret 被覆盖、换账号重来），只剩换钥一条路：

1. `node scripts/keygen.mjs --force` 生成新密钥对，新的 `keyId`
2. `npx wrangler secret put LICENSE_PRIVATE_KEY` 与 `LICENSE_PUBLIC_KEY` 两把一起重写
3. 客户端内置的公钥换成新的，发一个版本
4. 老授权全部重签

因为客户端认的是内置公钥，换钥之后老 `.lic` 在新版客户端里验不过，历史上发出去的授权等于全部作废。

所以私钥最好提前留一份底：具体怎么备份、丢了怎么还原，见 [密钥备份](#密钥备份)。那不是必做项，不备份也能正常签发，只是遇上「本地删了、Worker 也没了」就只能走换钥这条路。

## 自动发布

推 `main` 之后不用再手敲 `wrangler deploy`：Actions 先把类型检查、测试、构建跑完，全过了才把 Worker 发上去。`develop` 和 PR 只跑检查，不碰线上。

### 一次性配置

发布要用到两条 Secret、一条变量，全在网页上点，不用装别的东西。

**1. 建一枚部署令牌**（Cloudflare 控制台）

右上角头像 → **My Profile** → 左侧 **API Tokens** → **Create Token** → 最下面 **Create Custom Token**，填：

| 项             | 值                                                                                                                        |
| -------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Token name     | `beehive-deploy`                                                                                                          |
| Permissions    | Account · Workers Scripts · Edit<br>Account · Account Settings · Read<br>Zone · Workers Routes · Edit<br>Zone · Zone · Read |
| Account Resources | Include · 你自己的账号                                                                                                 |
| Zone Resources | Include · guohv.com                                                                                                       |

点 **Continue to summary** → **Create Token**，弹出的那串值只显示一次，先存到记事本。

**2. 记下 Account ID**

控制台首页右栏，或 `npx wrangler whoami` 打出来的那串十六进制。

**3. 填进 GitHub 仓库**

仓库页 → **Settings** → 左侧 **Secrets and variables** → **Actions**：

- **Secrets** 页签 → **New repository secret**，加两条：`CLOUDFLARE_API_TOKEN`（第 1 步那串）、`CLOUDFLARE_ACCOUNT_ID`（第 2 步那串）
- **Variables** 页签 → **New repository variable**，加一条：`BEEHIVE_D1_ID`，值是 [建库建表](#建库建表) 里 `d1 create` 返回的库 id

每个仓库各配一份，Secret 不能跨仓库共享。

### 之后怎么发

改完推 `main`，Actions 里依次是 `类型检查与构建` → `看凭据齐不齐` → `发布到 Cloudflare`。前面没过就不发；`develop` 与 PR 只走到检查就停。

令牌还没配的时候，`看凭据齐不齐` 会留一条提示然后跳过发布，`main` 不会飘红。本地 `npx wrangler deploy` 照旧能用，两条路不冲突。

发布用的 `wrangler.jsonc` 不入库，由 `scripts/ci-wrangler.mjs` 拿 `wrangler.example.jsonc` 现场拼一份，库 id 从上面那条变量取。想在本机看一眼拼出来是什么样：

```powershell
cd F:\CodingMan\beehive
$env:BEEHIVE_D1_ID = "建库时返回的 id"
node scripts/ci-wrangler.mjs "$env:TEMP\wrangler.check.jsonc"
```

## 全新部署

从空账号走到线上可用。命令大多在 `apps/api-worker` 里跑：代码块开头写 `cd apps/api-worker` 的，是给还没进这个目录的人用的；进去之后，从 [建库建表](#建库建表) 到 [写入密钥](#写入密钥) 都在这里接着跑，只有 `build:web` 要回仓库根。Windows 用 PowerShell。

### 前置准备

- Node ≥ 22.12 已装好
- 代码已经在本地，`npm install` 跑完（见 [本地体验](#本地体验)），没装依赖后面 `build:web` 会失败
- Cloudflare 账号已登录：`npx wrangler login`，之后 `npx wrangler whoami` 能看到账号名与 Account ID
- R2 已在控制台开通（Dashboard → R2 → 开通，需要绑支付方式，免费用量见 [免费额度](#免费额度)）
- 要绑自有域名，先把域名托管到同一个账号；没有域名也能先用 `*.workers.dev` 跑通
- 这个域名以前绑过别的 Worker 或 Pages 项目的话，先按 [域名占用](#域名占用) 解绑，否则「绑定域名」那一步会直接失败

### 复制配置

[部署导览](#部署导览)里十条的第 1 步。克隆完、`npm install` 跑过之后，把模板复制成自己的一份：

```powershell
cd F:\CodingMan\beehive
Copy-Item apps/api-worker/wrangler.example.jsonc apps/api-worker/wrangler.jsonc
```

这一步不能省。`setup:local`、`dev:api`、`build:web`、`wrangler deploy` 全都要读 `wrangler.jsonc`，缺了会直接报找不到配置文件。

本地开发不需要改这个文件：`database_id` 留着全零，wrangler 会把库落到 `.wrangler/` 里；`APP_ORIGIN` 是 `http://localhost:5173`，正好对上 Vite。要上线才换成真实的库 id、域名和路由，分别在 [建库建表](#建库建表) 与 [绑定域名](#绑定域名) 里改。

这个副本不会进仓库。所以你 `git status` 永远是干净的，`git pull` 也不会跟你本地那份打架。

### 建库建表

先建库。这一步产出 `database_id`，它是 Worker 连库的唯一凭据：

```powershell
cd apps/api-worker
npx wrangler d1 create beehive
```

把打印出来的 `database_id` 填进 `wrangler.jsonc` 的 `d1_databases[0].database_id`，替换那串全零占位。

**这一步漏了，后面会出现很迷惑的现象**：`npx wrangler d1 execute beehive --remote --command "SELECT 1"` 能跑（它按库名解析），但 `--file` 导入会报 `7404 / The database 00000000-... could not be found`（导入接口直接拿 id 拼地址），Worker 运行时的查询也会失败。

然后建表：

```powershell
npx wrangler d1 execute beehive --remote --file=migrations/0001_init.sql
npx wrangler d1 execute beehive --remote --file=migrations/0002_ops.sql
npx wrangler d1 execute beehive --remote --command "SELECT group_concat(name, ',') AS tables FROM sqlite_master WHERE type='table'"
```

前两条会先问一次 `Ok to proceed?`，按 `y` 回车。那句警告说的是导入期间库暂时不可查询，空库上没什么可担心的；不想每次交互就加 `--yes`。

验收：表名里有 `users`、`sessions`、`projects`、`licenses`、`login_attempts`、`audit_logs`、`backup_runs` 七张。`_cf_KV` 是平台自带的，不算在内。

不同版本打印的收尾不一样：有的只给一句 `Executed 1 command`，有的会列出 `Processed 13 queries` 和一张统计表。这些都不代表表真的建好了，导入失败也可能只报个 0 行。验收一律看最后那条 `SELECT`，不看中间提示。

### 建立存储

在 `apps/api-worker` 目录下执行：

```powershell
npx wrangler r2 bucket create beehive-backups
npx wrangler r2 bucket list
```

桶名和 `wrangler.jsonc` 里 `r2_buckets[0].bucket_name` 一致，写错定时备份会一直失败，但站点本身照常跑，很容易被忽略。

`create` 跑完会追问一句 `Would you like Wrangler to add it on your behalf?`，**选 `no`**。选 `yes` 它会往配置里再插一条 `binding: "beehive_backups"`、还带上 `remote: true`，和已有的 `BACKUP_BUCKET` 指向同一个桶，等于一个桶绑两次，部署时报 `binding ... duplicate`；顺带还会把整个 `wrangler.jsonc` 重排成 Tab 缩进，凭空多出一堆无关改动。已经选错了的话，把多出来的那条删掉，只留 `binding` 为 `BACKUP_BUCKET` 的那一条。

### 生成密钥

```powershell
node scripts/keygen.mjs
```

打印私钥路径、公钥路径和 `keyId`。`keyId` 和刚拿到的库 id 一起写进根目录 `.env`：先 `Copy-Item .env.example .env`，再填 `KEY_ID` 与 `D1_DATABASE_ID` 两行。这个文件不进仓库、没有程序读它，作用就是过一阵子还认得出哪把钥配哪个库。管理员账号密码等 [建立账号](#建立账号) 那步定了再补。

脚本最后还会打印两行，让你写进 `apps/api-worker/.dev.vars`。这个文件是 `wrangler dev` 在本地读 Secret 的地方：一条 `LICENSE_PRIVATE_KEY`、一条 `LICENSE_PUBLIC_KEY`，内容就是两把 pem 折成单行，和线上 Worker 里那两条 Secret 一一对应——线上走 `wrangler secret put`，本地走这个文件，名字和值完全一样，只是载体不同。文件不存在就新建，整段贴进去即可；它被 `.gitignore` 排除，不会进仓库。

只做线上部署可以不写这个文件，`deploy` 根本不看它。等想在本机跑起来时，回仓库根执行一次 `npm run setup:local` 也行：它会沿用 `data/keys` 下已有的密钥（不覆盖，`keyId` 不变），把 `.dev.vars` 按上面的格式补齐，顺便建好本地表和本地管理员。本地这套是独立的，跟线上那个 `admin` 不是同一个账号。

想连两把 pem 一起在本地留个底，见 [密钥备份](#密钥备份)，那里有一条命令把两个值写进 `.env`。

这对密钥就是你的签发身份：`.lic` 用私钥签，客户端用公钥验。它的丢失后果和抢救办法在 [密钥存续](#密钥存续) 里，部署完再读一遍不迟。

### 建立账号

```powershell
node scripts/seed-admin.mjs admin '至少十位的密码' | Set-Content data/seed-admin.sql -Encoding utf8
npx wrangler d1 execute beehive --remote --yes --file=data/seed-admin.sql
Remove-Item data/seed-admin.sql
npx wrangler d1 execute beehive --remote --command "SELECT username, role, status FROM users"
```

第一行别写成 `> data/seed-admin.sql`。Windows PowerShell 的 `>` 会写成 UTF-16，wrangler 读出来一句语句都没有，只在屏幕上回一句 `Executed 0 queries`，看着像成功，库里一行也没进——这个坑很难当场发现，验收必须看最后那条 `SELECT`。`Set-Content -Encoding utf8` 写出来的文件它认。

验收：一行 `admin | admin | active`。`seed-admin.sql` 里是密码哈希，跑完就删，别留在磁盘上。密码用单引号包住，里面有 `$` 也不会被 PowerShell 展开。

第一个管理员只能这样产生，界面上造不出第二个管理员。之后加人走账号管理页，加出来的都是普通用户。

### 写入密钥

`wrangler secret put` 只认终端里手敲或粘贴，**不吃管道**——`Get-Content -Raw … | npx wrangler secret put …` 会一直停在 `Enter a secret value:`，一千七百多个字符粘进控制台还容易被截断。所以先落一个临时 JSON，再整批推上去：

```powershell
$secrets = @{ LICENSE_PRIVATE_KEY = (Get-Content -Raw data/keys/private.pem).Trim(); LICENSE_PUBLIC_KEY = (Get-Content -Raw data/keys/public.pem).Trim() }
$secrets | ConvertTo-Json | Set-Content "$env:TEMP\beehive-secrets.json" -Encoding utf8
npx wrangler secret bulk "$env:TEMP\beehive-secrets.json"
Remove-Item "$env:TEMP\beehive-secrets.json"
npx wrangler secret list
```

五行对应五个动作：读两把 pem 进哈希表、写成 JSON、整批上传、清临时文件、验收。全程 PowerShell 原生，不经过 `node -e`——Windows 控制台会把 `require("fs")` 里的双引号吃掉，变成 `require(fs)`。JSON 落在系统临时目录，不在仓库内，用完当场删。

注意用 PowerShell 7（`pwsh`）执行。5.1 的 `Set-Content -Encoding utf8` 会加 BOM，JSON 带 BOM 解析会失败。

第一次写 Secret 时云端还没有这个 Worker，wrangler 会问是否创建，它会自建同名空壳——部署时被真实代码整个覆盖，不影响。重复执行不改对：同名键直接覆盖，不会变成四条。

`bulk` 认两种输入：`{ "名字": "值" }` 的 JSON，或 `NAME=值` 的 .env。想换一种写法、或者只想改其中一把，也可以单条来：`npx wrangler secret put LICENSE_PRIVATE_KEY` 会停在 `Enter a secret value:`，把 `node -e` 折出来的那一行贴进去回车。后端对字面 `\n` 和真换行都能还原，不用纠结格式。

验收：`secret list` 里 `LICENSE_PRIVATE_KEY`、`LICENSE_PUBLIC_KEY` 两个名字都在，`type` 是 `secret_text`；只有名字、值取不回来，这也正是它比 `vars` 安全的地方。

两把必须是同一对。只换其中一把，签发时自检就会报 `5202`。

想把这两把也在本地留个底，见 [密钥备份](#密钥备份)。

### 构建部署

先把前端构建出来，再发布 Worker。前端必须先有产物，Worker 的 `assets` 指向 `../web/dist`，目录是空的会部署失败或者发出去一个白页。

```powershell
cd F:\CodingMan\beehive
npm run build:web
cd apps/api-worker
npx wrangler deploy
```

- `npm run build:web` 在根目录跑，做类型检查并输出到 `apps/web/dist`
- `npx wrangler deploy` 必须在 `apps/api-worker` 下跑，因为 `wrangler.jsonc` 在这个目录。在根目录跑会找不到配置
- `npm run deploy` 与 `npx wrangler deploy` 完全等价，前者只是 `package.json` 里的一条脚本。两者都写在这里，是因为不少人搜到的是后一种写法
- CI 只做 `--dry-run` 校验，不会替你部署。发布永远是本地这条命令

部署前再确认三处：`database_id` 已换成真实值、`APP_ORIGIN` 是实际访问地址、`routes` 只在绑定域名之后才加。

验收：部署输出里有 Version ID、`env.DB` / `env.BACKUP_BUCKET` 绑定、静态资源数量、`schedule: 0 18 * * *`；`npx wrangler deployments list` 能看到这次记录。

### 域名占用

一个自定义域名同一时间只能绑一个 Worker 或 Pages 项目。绑定新项目时如果报 `This domain is already in use`、`already has a Worker`，或者页面停在旧版本、登录接口返回旧数据，基本都是旧绑定没解。

**谁在占着它**，常见就三种：

| 来源 | 怎么看 | 怎么处理 |
| --- | --- | --- |
| 以前部署过的旧 Worker | Workers & Pages 列表里找名字眼熟的 | 进那个项目 → Settings → Domains & Routes → Custom Domains 右侧 `...` → Remove |
| 某个 Pages 项目 | 列表里带 `Pages` 标签的那个 | 进 Pages 项目 → Custom domains → Remove |
| 域名托管在别的 Cloudflare 账号 | 当前账号的域名列表里根本没有这个域名 | 先把 zone 迁到当前账号，或用当前账号重新添加域名并改 NS |

只查 Worker 侧不够，DNS 里可能还留着一条指向 `*.workers.dev` 的 CNAME。解绑之后到 DNS → Records 里看一眼，指向 `xxx.workers.dev` 的那条如果还在，删掉它，否则浏览器可能还在访问旧入口。

**操作顺序**：先解绑，再绑新项目。反过来做只会多一次失败重试。

**验证解绑干净**：

```powershell
Resolve-DnsName 你的域名 -Type CNAME | Select-Object Name, NameHost
```

返回结果里不该再出现 `workers.dev`。控制台里那个域名也不该出现在任何项目的 Custom Domains 下。

几个容易忽略的点：

- 删 Worker 时 Cloudflare 会一并释放它的自定义域名，但 DNS 记录和证书偶尔会残留一会儿，别急着立刻重新绑，等一两分钟
- `*.workers.dev` 是平台自动给的子域，不占自定义域名，不受这里影响
- 换绑之后证书要重签，刚绑上可能短暂报证书错误，属于正常
- 一个 Worker 可以绑多个域名，但同一个域名不能同时挂两个 Worker

### 绑定域名

上一节查的是「域名有没有被别人占着」，这一节才是真正把域名挂到 Worker 上。没报 `already in use` 就直接做这里。

推荐写进配置：一条命令就能重建，不用回控制台点。

**第一步，改 `apps/api-worker/wrangler.jsonc`**。找到文件末尾这几行：

```jsonc
  "vars": {
    "DB_DRIVER": "d1",
    // 本地开发用这个；上线后改成实际访问的域名，一字不差
    "APP_ORIGIN": "http://localhost:5173",
    "SESSION_TTL_HOURS": "12",
    "BACKUP_RETENTION_DAYS": "14",
  },
  // 绑了自定义域之后解开下面三行，把域名改掉，再部署一次
  // "routes": [{ "pattern": "beehive.example.com", "custom_domain": true }],
  // "workers_dev": false,
  // "preview_urls": false
}
```

改成这样（域名换成你自己的，其余一字不动。模板里 `APP_ORIGIN` 上方那行「本地开发用这个」的注释这时已经过时，跟着删掉，别留在生产域名头上）：

```jsonc
  "vars": {
    "DB_DRIVER": "d1",
    "APP_ORIGIN": "https://beehive.guohv.com",
    "SESSION_TTL_HOURS": "12",
    "BACKUP_RETENTION_DAYS": "14",
  },
  "routes": [{ "pattern": "beehive.guohv.com", "custom_domain": true }],
  "workers_dev": false,
  "preview_urls": false
}
```

四处改动，每处都有原因：

| 改动 | 为什么 |
| --- | --- |
| `APP_ORIGIN` 换成 `https://你的域名` | 它是 Cookie 的同源判据，和浏览器地址栏差一个字符就登不上或刚登录就掉线 |
| 解开 `routes` 并把域名填对 | `custom_domain: true` 让 wrangler 自动加 DNS 记录、签证书 |
| `workers_dev: false` | 关掉 `*.workers.dev` 那个默认子域，只留自有域名；上一节部署时的两条 WARNING 到此消失 |
| `preview_urls: false` | 关掉预览地址，别人拿不到绕过域名的入口 |

`APP_ORIGIN` 三个细节：必须是 `https://`、不带结尾斜杠、不带 `www`（除非你的域名本身带）。`pattern` 里只写域名，不写 `https://`，也不带路径。

**第二步，再部署一次**：

```powershell
# api-worker 下部署
npx wrangler deploy
```

`vars` 和 `routes` 都写在配置文件里，只有 `deploy` 会把它们推上去，改完不部署等于没改。

**第三步，看输出对不对**。这一次应当与上次有三处不同：

- 不再出现 `workers_dev` 与 `preview_urls` 那两条 WARNING
- `env.APP_ORIGIN` 显示新域名
- 末尾除了 `https://beehive-api.<子域>.workers.dev`，还多一行 `beehive.guohv.com (custom domain)`

证书是绑定时现签的，输出成功不代表立刻可用，等一到两分钟再访问。

**第四步，验域名通了**：

```powershell
Invoke-RestMethod https://beehive.guohv.com/api/health
```

返回一段 JSON 就说明域名、证书、Worker 三者串上了。如果报 `Could not resolve host`，DNS 还没下发；报证书错误，再等一会儿；报 522/523，回控制台看 Custom Domains 里那条绑定状态是不是 `Initializing`。

不想改配置，也可以去控制台点：Workers & Pages → `beehive-api` → Settings → Domains & Routes → Add → Custom domain，填域名后 Cloudflare 自动加记录。但 `APP_ORIGIN` 仍然要按第一步改、按第二步部署——这一条两种方式都躲不掉。控制台绑的话，下次重建 Worker 要记得再点一遍。

验收：`https://你的域名/api/health` 返回 JSON，页面能打开登录页，DevTools 的 Cookies 里有会话 Cookie。

### 上线验收

按顺序打勾，任何一条不过就先解决再往下：

```powershell
Invoke-RestMethod https://beehive.guohv.com/api/health
Invoke-WebRequest https://beehive.guohv.com/api/projects -SkipHttpErrorCheck | Select-Object StatusCode
```

- `/api/health` 返回 `{"code":0,...}` 且 `db` 为 `up`
- `/api/projects` 不带 Cookie 返回 401
- 用 admin 登录，能进看板
- 刷新页面不掉登录，Cookie 带 `HttpOnly`
- 运维页显示数据库连接正常、备份状态、到期提醒
- `/licenses` 直接访问也能打开（单页应用回退正常，不是 404）
- 响应头里有 `X-Frame-Options`、`nosniff`、`no-referrer`

### 日志查看

终端里看实时日志：

```powershell
npx wrangler tail beehive-api --format pretty
```

这条命令要连 `tail.developers.workers.dev` 的 WebSocket。部分网络下这个域名会被解析到假地址（形如 `69.162.x.x`，或 `face:b00c` 开头的 IPv6），症状是先打印 `Successfully created tail`，紧接着 `ETIMEDOUT`、`EPROTO` 之类的报错。跟账号、权限、Worker 都没关系，是 DNS 被污染，换网络或挂代理也未必能过。

连不上就改用控制台，效果一样：

1. `dash.cloudflare.com` → Workers & Pages → `beehive-api` → Observability
2. 首次使用会提示「Workers Observability 已禁用」，点启用。免费计划每天 0.5 GB 事件额度，这套系统的量用不到百分之一，不会产生费用
3. 右上角「实时」开一个实时面板，或直接用「过去 1 小时」查已经发生的请求

面板里每个请求一行，展开能看到方法、路径、状态码、耗时，以及代码里 `console.log` 的输出。排障时先看 5xx 与耗时异常的那几条。

### 备份验证

cron 随 `triggers.crons` 一起生效，不用单独开：

```powershell
npx wrangler d1 execute beehive --remote --command "SELECT trigger, status, size, storage_key, created_at FROM backup_runs ORDER BY created_at DESC LIMIT 3"
npx wrangler r2 object get "beehive-backups/backups/<上面的文件名>" --file=beehive-test.json --remote
```

- 运维页点「立即备份」，或等北京时间 02:00
- `backup_runs` 出现一行 `manual` 或 `cron`，`status = ok`
- 用 `--remote` 能把对象取回本地，内容里能看到 `version`、`exportedAt`、`projects`、`licenses`

`r2 object get` 不带 `--remote` 会去查本地模拟桶，报 key 不存在；这是最容易误判的一处。

库还是空的时候备份只有几十字节，正常。备份只含项目与授权，不含账号与会话，恢复后管理员要用脚本重建。

## 密钥备份

**这一节是可选项，不是必选项。** 不备份照样能签发、能验签、能导数据，功能上没有任何差别；只有「本地 `data/keys` 没了、线上 Worker 也没了」这种两头都丢的情况，才会付出换钥的代价。打算长期运营的话，建议花十分钟做一遍，做完这一个顾虑就没了。

### 备份内容

真正需要留底的只有两个文件，在 `apps/api-worker/data/keys/` 下：

| 文件          | 内容             | 泄露后果           | 丢失后果                     |
| ------------- | ---------------- | ------------------ | ---------------------------- |
| `private.pem` | Ed25519 私钥     | 别人能伪造任意授权 | 无法再签发，只能换钥         |
| `public.pem`  | 对应公钥         | 无，本来就要发出去 | 自检和客户端内置的公钥对不上 |

再记一个号码：`keyId`，`node scripts/keygen.mjs` 会打印，形如 `8172af2a6d077d01`。它是公钥哈希的前 16 位，客户报「授权验证失败」时靠它确认是哪一对密钥出的授权。

同时要清楚哪些地方**没有**私钥，别指望在那找到：

- D1 里只有项目、授权、审计、备份记录，签名是拿 Secret 现算的，私钥不落库；
- Worker 的 Secret 只写不可读，`wrangler secret list` 只给名字，页面和 API 都取不回值；
- 根目录 `.env` 只是明文备忘，程序从来不读它。

### 备份方式

三种做法，可靠度从高到低，至少做前两种里的一个。

**一、密码管理器加密备注**（最推荐）

新建一条记录，标题写「Beehive 授权私钥」，正文粘私钥全文、公钥全文、`keyId`。pem 是多行文本，备注框能原样保存，取用时也不会被折行搞乱。换机器、重装系统都不影响。

**二、根目录 `.env`**（最方便，但是明文）

一条命令搞定，在仓库根执行。没有 `.env` 就先按 `.env.example` 复制一份，然后把两把 pem 折成单行写进去：

```powershell
node -e 'const fs=require("fs");if(!fs.existsSync(".env"))fs.copyFileSync(".env.example",".env");const one=p=>fs.readFileSync(p,"utf8").trim().replaceAll("\n","\\n");let t=fs.readFileSync(".env","utf8");for(const [k,v] of [["LICENSE_PRIVATE_KEY",one("apps/api-worker/data/keys/private.pem")],["LICENSE_PUBLIC_KEY",one("apps/api-worker/data/keys/public.pem")]]){const line=k+"=\""+v+"\"";const re=new RegExp("^"+k+"=.*$","m");t=re.test(t)?t.replace(re,()=>line):t.replace(/\s*$/,"")+"\n"+line+"\n"}fs.writeFileSync(".env",t)'
```

它只改 `LICENSE_PRIVATE_KEY` 与 `LICENSE_PUBLIC_KEY` 这两行：有就覆盖，没有才追加，跑几遍都不会变成四行。写进去的是单行格式，中间全是 `\n` 字面量，看着像一长串，这是对的。`KEY_ID` 与库 id 用同样的办法手填，反正只有十几个字符。

不想要这条命令也行，手动来：`node -e "const fs=require('fs');process.stdout.write(fs.readFileSync('data/keys/private.pem','utf8').trim().replaceAll('\n','\\n'))"`（在 `apps/api-worker` 下跑）打印一行，复制到 `.env` 的 `LICENSE_PRIVATE_KEY="…"` 里，公钥同理。

单行格式还有个好处：这一行可以原样粘给 `npx wrangler secret put`，以后重建 Worker 不用再折一次。

`.env` 在 `.gitignore` 第 5 行，不参与构建、不会被部署、`git log` 里查不到。但它是明文：别放进 OneDrive、iCloud 这类同步目录，别截图，别发聊天工具。

**三、离线介质**

U 盘存一份，或者打印一张纸放抽屉。适合当最后一道保险——账号被封、机房搬家、云上东西全没了的时候，只有它还在。

**不要做的**：提交进仓库（私有库也不行）、写进代码注释、贴进工单或群聊、传网盘公开链接。

### 核对密钥

备份完核对一次，确认手里这份和线上是同一对。在仓库根目录执行：

```powershell
node -e "const c=require('crypto'),fs=require('fs');const p=fs.readFileSync('apps/api-worker/data/keys/public.pem');console.log(c.createHash('sha256').update(c.createPublicKey(p).export({type:'spki',format:'der'})).digest('hex').slice(0,16))"
```

打印的 16 位应该与 `KEY_ID` 一模一样。对不上说明拿的是另一对密钥，先查清楚再往下走，别急着签发。

### 三种情况

丢的东西不同，救法也不同。先对号再动手。这三种情况都**不要重跑 `npm run setup:local`**——库里有数据时它会重写 `.dev.vars`，还会让你重设管理员密码。

#### 本地丢失

`reset:local` 清过头、换电脑、手滑删了目录，`data/keys` 空了，但备份还在。

1. 在仓库根目录还原，把 `.env` 里那两行拆回两个 pem：

```powershell
node -e "const fs=require('fs');const q=String.fromCharCode(34);const t=fs.readFileSync('.env','utf8').split(/\r?\n/);const g=k=>{const l=t.find(x=>x.startsWith(k));const a=l.indexOf(q);return l.slice(a+1,l.lastIndexOf(q))};const u=s=>s.split('\\n').join('\n');fs.mkdirSync('apps/api-worker/data/keys',{recursive:true});fs.writeFileSync('apps/api-worker/data/keys/private.pem',u(g('LICENSE_PRIVATE_KEY'))+'\n');fs.writeFileSync('apps/api-worker/data/keys/public.pem',u(g('LICENSE_PUBLIC_KEY'))+'\n')"
```

2. 按上一节核对 `keyId`，对得上才算还原成功。
3. 本地开发还要同步 `apps/api-worker/.dev.vars`：它也是两行单行转义，内容和 `.env` 那两行完全相同。只在线上用不到这步。
4. 收尾自检：

```powershell
cd apps/api-worker
node scripts/license-selftest.mjs
```

能跑通，说明私钥可用、公钥匹配，签发链路是通的。

#### 线上丢失

删过 Worker、覆盖过 Secret、换过 Cloudflare 账号，本地 pem 还在，线上那份没了。

```powershell
cd apps/api-worker
node -e "const fs=require('fs');process.stdout.write(fs.readFileSync('data/keys/private.pem','utf8').trim().replaceAll('\n','\\n'))"
npx wrangler secret put LICENSE_PRIVATE_KEY
node -e "const fs=require('fs');process.stdout.write(fs.readFileSync('data/keys/public.pem','utf8').trim().replaceAll('\n','\\n'))"
npx wrangler secret put LICENSE_PUBLIC_KEY
npx wrangler secret list
```

每条 `secret put` 会等你在提示符后粘贴，把上一条命令输出的整行粘进去回车即可。最后一条应看到两个名字。Secret 写完立即生效，不用重新部署；稳妥起见签发一份 `.lic` 验一下。

#### 全部丢失

本地、`.env`、Worker Secret 三处都没有了——**找不回来**，只能换钥：

1. `node scripts/keygen.mjs --force` 生成新的一对，记下新的 `keyId`
2. 两条 Secret 重写
3. 客户端内置的公钥换成新的，重新发版
4. 老授权逐份重签

### 换钥后果

客户端只认自己内置的那把公钥。换钥之后，老 `.lic` 在新版客户端里一律验不过，等于已经发出去的授权全部作废。所以备份要趁早——这一节虽然可选，但真到用的时候，它是唯一能避免「老客户全部重签」的动作。


## 重置重来

已经部署过，想把测试数据抹掉、或者整套推倒重来。先分清三种力度，别一上来就删库。

### 适用场景

| 你的目的                             | 用哪一节                  | 会不会换库 id |
| ------------------------------------ | ------------------------- | ------------- |
| 只清测试数据，保留域名和部署         | [清空数据](#清空数据)     | 不会          |
| 想换个库名或重建库                   | [换库重来](#换库重来)     | 会            |
| 想体验新人全流程，全部从零           | [全删重来](#全删重来)     | 会            |

三种力度都会碰到同一件事：域名如果以前绑过别的项目，先按 [域名占用](#域名占用) 解绑，再往下做。

### 清空数据

这是最常用的：验收、试签发、测试吊销之后，把业务数据清干净，当成正式项目开始用。表结构不动，不用重跑迁移，也不用重新部署。

先把旧备份的键记下来，清表之后就查不到了：

```powershell
npx wrangler d1 execute beehive --remote --command "SELECT storage_key FROM backup_runs"
```

然后按外键顺序清表，先子后父：

```powershell
$sql = @"
DELETE FROM licenses;
DELETE FROM projects;
DELETE FROM sessions;
DELETE FROM login_attempts;
DELETE FROM audit_logs;
DELETE FROM backup_runs;
DELETE FROM users;
"@
Set-Content -Path "$env:TEMP\bh-reset.sql" -Value $sql -Encoding utf8
npx wrangler d1 execute beehive --remote --yes --file="$env:TEMP\bh-reset.sql"
Remove-Item "$env:TEMP\bh-reset.sql"
```

为什么不能一条条删：授权只有「吊销」，没有删除接口，吊销记录会永久留下；项目挂过授权就删不掉；审计与登录记录本来就没有删除入口。想干净只有整表清空这一条路。

### 重建账号

清表把管理员也删了，必须补回来：

```powershell
node scripts/seed-admin.mjs admin '你的密码' > data/seed-admin.sql
npx wrangler d1 execute beehive --remote --yes --file=data/seed-admin.sql
Remove-Item data/seed-admin.sql
npx wrangler d1 execute beehive --remote --command "SELECT username, role, status FROM users"
```

新账号的 id 是新的 UUID，跟原来不同，不影响登录和权限。

### 清理对象

R2 里还躺着测试期间的备份，按文件名删掉：

```powershell
npx wrangler r2 object delete "beehive-backups/backups/<文件名>" --remote
```

也可以到控制台 R2 → `beehive-backups` 里勾选删除。删完运维页会显示「从未备份」，等下一个 02:00 cron 跑一次就恢复。

### 换库重来

想保留旧库做对照、或者旧库被写坏，就换一个新库：

```powershell
npx wrangler d1 create beehive-v2
```

把新的 `database_id` 换进 `wrangler.jsonc`（`database_name` 也可以一起改成 `beehive-v2`），然后走一遍 [建库建表](#建库建表) 与 [建立账号](#建立账号)。Secret 不用动，密钥还是那一对。最后：

```powershell
cd F:\CodingMan\beehive
npm run build:web
cd apps/api-worker
npx wrangler deploy
```

确认新库能用之后再删旧的：`npx wrangler d1 delete beehive`。旧库留着也不花钱，只是列表里多一条。

### 全删重来

模拟新人、或者彻底换一套身份时用。顺序是先解绑域名，再删 Worker，最后删库和桶：

1. **解绑域名**。Workers & Pages → 旧 Worker → Settings → Domains & Routes → Custom Domains → Remove；再到 DNS → Records 检查有没有残留的 `xxx.workers.dev` CNAME。细节见 [域名占用](#域名占用)。
2. **删资源**。本地 `wrangler.jsonc` 还在的话，在 `apps/api-worker` 目录下跑：

```powershell
npx wrangler delete                     # 删 Worker，自定义域会一起释放
npx wrangler d1 delete beehive          # 删库，数据不可恢复
npx wrangler r2 bucket delete beehive-backups
```

三条命令都读当前目录的 `wrangler.jsonc`，所以**必须赶在第 3 步删配置之前跑**。本地目录已经清空、换了台没配置过的机器、或者先删了配置才想起删资源，这三条会报找不到配置文件——这是正常的，改到控制台删，顺序一样：

| 资源   | 控制台路径                                                    |
| ------ | ------------------------------------------------------------- |
| Worker | Workers & Pages → `beehive-api` → Settings 拉到最底 → Delete  |
| D1     | Storage & Databases → D1 → `beehive` → Delete                 |
| R2     | Storage & Databases → R2 → `beehive-backups` → 清空对象 → 删桶 |

桶里只要还有对象，`r2 bucket delete` 就会失败。删桶之前先把 `backups/` 下的文件清掉（控制台勾选删除，或按 [清理对象](#清理对象) 那条命令逐个删），桶空了再删。

3. **清本地配置**。把本地这份 `wrangler.jsonc` 也删掉，重新 `Copy-Item wrangler.example.jsonc wrangler.jsonc`，然后从 [全新部署](#全新部署) 的第一步开始走。连整份代码一起删掉的，重新 clone 一份再复制配置，效果一样。

先解绑的原因很实际：Worker 删掉之后，自定义域名虽然会跟着释放，但 DNS 里那条 CNAME 有时要等一会儿才消失；如果立刻在同一个域名上绑新 Worker，碰到残留记录就会报占用，让人以为没删干净。手动解绑一次，顺序就是确定的。

**Worker 删掉，两条 Secret 一起没了。** 这一步之后，用旧私钥签的授权不会失效（客户端认的是内置公钥），但后台再也签不出同 `keyId` 的新授权。全新演练时新生成一对就行，`keyId` 会变，旧 `.lic` 在新后台里查不到记录。

### 复位核对

清完跑一条汇总，四个数对得上才算复位成功：

```powershell
npx wrangler d1 execute beehive --remote --command "SELECT (SELECT COUNT(*) FROM users) AS u, (SELECT COUNT(*) FROM projects) AS p, (SELECT COUNT(*) FROM licenses) AS l, (SELECT COUNT(*) FROM audit_logs) AS a, (SELECT COUNT(*) FROM backup_runs) AS b"
```

期望 `u=1, p=0, l=0, a=0, b=0`。然后回到站点，旧会话已经失效，会跳到登录页，用 admin 重新登录，看板应该全是 0。

几点要提前知道：

- 密钥没换，所以之前签出去的测试 `.lic` 依然能验签通过，只是后台查不到记录，也没法吊销
- 表还在，不用跑迁移；`_cf_KV` 是平台自己的，不用管
- 如果只想清掉某一年的审计，现有界面做不到，只能整表清空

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
这就是 `check-local.mjs` 在拦你，它会把缺的那一项和该跑的命令都打出来。常见是 `.dev.vars`、`data/keys` 被 `reset:local` 清了，或者刚 clone 还没复制 `wrangler.jsonc`。

**部署成功，打开就报 7404 或查不到库**
`wrangler.jsonc` 里的 `database_id` 还是全零占位。换成 `npx wrangler d1 create` 返回的真实 id 再部署一次。注意 `--command` 查询可能看起来正常，因为它按库名解析，别被这一点骗过去。

**改了 `wrangler.jsonc` 没生效**
`vars`、`routes`、`assets` 都是部署期配置，改完要重新 `npx wrangler deploy`；本地 `wrangler dev` 要重启进程。

**签发报 `5202`（密钥不匹配）**
私钥和公钥不是一对，通常是只换了其中一个。本地重跑 `setup:local`（已有密钥会沿用，需要换就删掉 `data/keys` 再跑），线上重新 `wrangler secret put` 两把都写。

**本地私钥丢了，能靠 `.env` 和数据库找回吗**
不能。`.env` 只有账号与库 id，D1 不存私钥，Secret 只写不可读。只要 Worker 还在就能继续签，但要落地成文件只能临时加导出接口。详见 [密钥存续](#密钥存续)。

**免费额度用超了会不会突然扣钱**
Workers Free 与 D1 免费层是硬停：到量直接报错，不扣费。R2 是免费额度加超额计费，没有熔断，但这套系统备份量级极小。详见 [免费额度](#免费额度)。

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
- 提交前跑 `npm run check` 与 `npm test`；CI 会再跑一遍，并做一次 `wrangler deploy --dry-run`。

## 项目文档

- [`docs/architecture.md`](docs/architecture.md)：运行形态、设计决策、数据模型、样式体系
- [`docs/release-checklist.md`](docs/release-checklist.md)：公开与发版前的阻断项清单
- [`CHANGELOG.md`](CHANGELOG.md)：版本变更

## 参与贡献

提 PR 之前看一遍 [CONTRIBUTING.md](CONTRIBUTING.md)，里面有代码约定与验证要求。参与即表示接受 [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)。安全问题不要开公开 Issue，走 [SECURITY.md](SECURITY.md) 里的私密通道。

## 项目许可

[MIT](LICENSE) © 2026 GuohvLiu
