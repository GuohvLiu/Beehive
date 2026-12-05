/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** 平台名称，用于标题与页头 */
  readonly VITE_APP_TITLE: string
  /** 平台描述，用于 meta 兜底 */
  readonly VITE_APP_DESCRIPTION: string
  /** 接口基础路径，前后端对接只改这里 */
  readonly VITE_API_BASE_URL: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

/** 构建时注入的版本号，取自 package.json */
declare const __APP_VERSION__: string
