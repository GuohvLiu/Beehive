const encoder = new TextEncoder();

export function encodeUtf8(value: string): Uint8Array<ArrayBuffer> {
  // 重新包一层：TextEncoder 在不同类型库下返回的泛型不同，这里统一落成 ArrayBuffer 视图
  return new Uint8Array(encoder.encode(value));
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export function base64ToBytes(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

// URL 安全的 base64：去掉补位，把 + / 换成 - _，可以直接放进 Cookie 与 URL
export function bytesToBase64Url(bytes: Uint8Array): string {
  return bytesToBase64(bytes).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}
