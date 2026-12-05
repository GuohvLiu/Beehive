import { base64ToBytes } from "../auth/base64.ts";

// .dev.vars、CI 变量里常见字面 \n，Secret 里粘的是真换行，这里统一还原
export function normalizePem(value: string): string {
  const text = value.includes("\\n") ? value.replaceAll("\\n", "\n") : value;
  return text.trim();
}

// 去掉 BEGIN/END 头尾与所有空白，剩下的就是 DER 的 base64
export function pemToDer(pem: string, label: "PRIVATE KEY" | "PUBLIC KEY"): Uint8Array<ArrayBuffer> {
  const body = normalizePem(pem)
    .replace(`-----BEGIN ${label}-----`, "")
    .replace(`-----END ${label}-----`, "")
    .replaceAll(/\s+/g, "");

  return base64ToBytes(body);
}
