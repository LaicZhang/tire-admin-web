import { formatTimeOnlyNumber } from "@/utils/time";
import CryptoJS from "crypto-js";

export async function getFileContentMd5(file: Blob): Promise<string> {
  try {
    const buf = await file.arrayBuffer();
    const wordArray = CryptoJS.lib.WordArray.create(new Uint8Array(buf));
    return CryptoJS.MD5(wordArray).toString().toLowerCase();
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : String(e));
  }
}

export function getUsernameOfOnlyNumber(): string {
  const randomPart = crypto.getRandomValues(new Uint32Array(1))[0] % 100;
  return formatTimeOnlyNumber() + randomPart;
}
