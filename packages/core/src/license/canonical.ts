// 签名对字节敏感，payload 必须按固定顺序序列化。
// 递归按 key 排序，数组保持原序，这样从数据库读回来重新拼装也不会变字节
export function canonicalJson(value: unknown): string {
  return JSON.stringify(sortValue(value));
}

function sortValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortValue);
  if (value === null || typeof value !== "object") return value;

  const source = value as Record<string, unknown>;
  const sorted: Record<string, unknown> = {};

  for (const key of Object.keys(source).sort()) {
    sorted[key] = sortValue(source[key]);
  }

  return sorted;
}
