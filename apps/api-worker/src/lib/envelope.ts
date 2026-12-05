// 一份码表就是全部对外错误语义，前端按码取文案，不解析 message
export const CODES = {
  ok: 0,
  badRequest: 4001,
  invalidCredentials: 4010,
  unauthenticated: 4011,
  accountDisabled: 4020,
  forbidden: 4030,
  notFound: 4040,
  conflict: 4090,
  tooManyAttempts: 4290,
  internalError: 5000,
  driverMismatch: 5101,
  databaseUnavailable: 5102,

  // 项目相关：字段级失败各自成码，前端才能给出“是哪一项不对”
  projectNameInvalid: 4101,
  projectSlugInvalid: 4102,
  projectDescriptionInvalid: 4103,
  projectFeatureInvalid: 4104,
  projectSlugDuplicated: 4091,
  projectHasLicenses: 4092,
  projectNotFound: 4041,

  // 授权相关：同样按字段分码
  licenseProjectNotFound: 4042,
  licenseProjectArchived: 4093,
  licenseMachineInvalid: 4111,
  licenseCustomerInvalid: 4112,
  licenseFeatureInvalid: 4113,
  licenseMaxUsersInvalid: 4114,
  licenseMaxDevicesInvalid: 4115,
  licenseExpiresAtInvalid: 4116,
  licenseNotFound: 4043,
  licenseAlreadyRevoked: 4094,
  licenseRevokeReasonInvalid: 4117,

  // 备份文件：结构、版本、项目标识三处各自成码
  backupInvalid: 4131,
  backupVersionUnsupported: 4132,
  backupSlugConflict: 4133,

  // 账号管理：界面只能建只读账号，字段错误各自成码
  userUsernameInvalid: 4141,
  userPasswordInvalid: 4142,
  userUsernameDuplicated: 4095,
  userCurrentPasswordInvalid: 4143,
  userPasswordUnchanged: 4144,
  userNotFound: 4044,
  userProtected: 4096,
  userStatusUnchanged: 4097,

  // 备份桶：手动触发或定时任务落盘失败
  backupRunFailed: 4134,

  // 服务端配置问题：密钥没配或公私钥不配对
  licenseKeyUnavailable: 5201,
  licenseKeyMismatch: 5202
} as const;

export type ErrorCode = (typeof CODES)[keyof typeof CODES];

export interface Envelope<T> {
  code: number;
  message: string;
  data: T | null;
}

export function ok<T>(data: T): Envelope<T> {
  return { code: CODES.ok, message: "ok", data };
}

// message 只给日志与调试看，一律英文；给人看的话术由前端拿 code 去语言包取，
// data 里放渲染话术需要的参数（上限、冲突的 slug 之类）
export function fail(code: ErrorCode, message: string, data: unknown = null): Envelope<unknown> {
  return { code, message, data };
}
