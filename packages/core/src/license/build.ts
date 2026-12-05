import { signPayload } from "./sign.ts";
import { LICENSE_VERSION, type LicenseFile, type LicensePayload } from "./types.ts";

export interface BuildLicenseInput {
  keyId: string;
  payload: LicensePayload;
  privateKey: CryptoKey;
}

export async function buildLicenseFile(input: BuildLicenseInput): Promise<LicenseFile> {
  return {
    v: LICENSE_VERSION,
    keyId: input.keyId,
    payload: input.payload,
    signature: await signPayload(input.privateKey, input.payload)
  };
}

// 落盘用的文本：两格缩进 + 结尾换行，人看得懂，diff 也稳定
export function serializeLicense(file: LicenseFile): string {
  return `${JSON.stringify(file, null, 2)}\n`;
}
