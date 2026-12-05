import type { PublicUser } from "@beehive/core";

export type Bindings = {
  DB: D1Database;
  DB_DRIVER: string;
  APP_ORIGIN: string;
  SESSION_TTL_HOURS: string;
  /** PKCS#8 私钥 PEM，只进 Secret 与本地 .dev.vars */
  LICENSE_PRIVATE_KEY: string;
  /** SPKI 公钥 PEM，签发后自检与客户侧验签共用 */
  LICENSE_PUBLIC_KEY: string;
  /** 备份桶。没绑定时定时任务照常跑，只记一条失败，不影响站点 */
  BACKUP_BUCKET?: R2Bucket;
  /** 备份保留天数，缺省 14 */
  BACKUP_RETENTION_DAYS?: string;
  /** 失败告警地址，收到的是 JSON：{ "text": "..." } */
  ALERT_WEBHOOK_URL?: string;
  /** 外部心跳地址，每次备份成功 GET 一次；任务停摆靠它的「没收到」告警 */
  HEALTHCHECK_PING_URL?: string;
};

// 中间件解出来的登录人挂在这里，路由不必再查一次会话
export type AppVariables = {
  user: PublicUser;
};

export type AppEnv = { Bindings: Bindings; Variables: AppVariables };
