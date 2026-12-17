import { formatTimeOnlyNumber } from "@/utils/time";
import { sha256Hex } from "./sha256";

/** 把 digest 结果（ArrayBuffer 或 Uint8Array）转成小写 hex。 */
function digestToHex(digest: ArrayBuffer | Uint8Array): string {
  const bytes = digest instanceof Uint8Array ? digest : new Uint8Array(digest);
  let hex = "";
  for (const byte of bytes) {
    hex += byte.toString(16).padStart(2, "0");
  }
  return hex;
}

/**
 * 计算文件内容 SHA-256（64 位小写 hex），用于图片秒传/上传声明校验。
 *
 * 优先使用 Web Crypto（原生、快）；非安全上下文等不可用环境回退到
 * 自封装的纯 JS 实现（见 ./sha256），不再依赖第三方 crypto-js。
 */
export async function getFileContentSha256(file: Blob): Promise<string> {
  try {
    const buffer = await file.arrayBuffer();
    const subtle = globalThis.crypto?.subtle;
    if (subtle) {
      try {
        const digest = await subtle.digest("SHA-256", buffer);
        return digestToHex(digest);
      } catch {
        // Web Crypto 不可用时回退到纯 JS 实现
      }
    }
    return sha256Hex(new Uint8Array(buffer));
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : String(e));
  }
}

export function getUsernameOfOnlyNumber(): string {
  const randomPart = crypto.getRandomValues(new Uint32Array(1))[0] % 100;
  return formatTimeOnlyNumber() + randomPart;
}
