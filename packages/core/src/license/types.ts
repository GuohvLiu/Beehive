// .lic v2：内容明文可读，签名只保证没被改过，不做加密
export const LICENSE_VERSION = 2;

export interface LicenseCustomer {
  name?: string;
  contact?: string;
  note?: string;
}

export interface LicensePayload {
  /** 授权编号，与 licenses.id 一致 */
  id: string;
  /** 项目标识，客户端据此决定加载哪个模块 */
  project: string;
  /** 机器指纹，空串表示不限机器 */
  machineId: string;
  customer: LicenseCustomer;
  features: string[];
  /** 并发用户数，null 表示不限 */
  maxUsers: number | null;
  /** 设备数，null 表示不限 */
  maxDevices: number | null;
  /** 签发时间，毫秒 */
  issuedAt: number;
  /** 到期时间，毫秒；null 表示永久 */
  expiresAt: number | null;
}

export interface LicenseFile {
  v: typeof LICENSE_VERSION;
  keyId: string;
  payload: LicensePayload;
  signature: string;
}
