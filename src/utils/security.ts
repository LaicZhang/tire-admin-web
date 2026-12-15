import { formatTimeOnlyNumber } from "@/utils/time";
import CryptoJS from "crypto-js";

/**
 * 计算文件内容 SHA-256（64 位小写 hex），用于图片秒传/上传声明校验。
 *
 * 优先使用 Web Crypto（原生、快）；非安全上下文等不可用环境回退到 CryptoJS。
 */
export async function getFileContentSha256(file: Blob): Promise<string> {
  try {
    const buf = await file.arrayBuffer();
    const subtle = globalThis.crypto?.subtle;
    if (subtle) {
      try {
        const digest = await subtle.digest("SHA-256", buf);
        return Array.from(new Uint8Array(digest), byte =>
          byte.toString(16).padStart(2, "0")
        ).join("");
      } catch {
        // Web Crypto 不可用时回退到纯 JS 实现
      }
    }
    const wordArray = CryptoJS.lib.WordArray.create(new Uint8Array(buf));
    return CryptoJS.SHA256(wordArray).toString().toLowerCase();
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : String(e));
  }
}

export function getUsernameOfOnlyNumber(): string {
  const randomPart = crypto.getRandomValues(new Uint32Array(1))[0] % 100;
  return formatTimeOnlyNumber() + randomPart;
}
