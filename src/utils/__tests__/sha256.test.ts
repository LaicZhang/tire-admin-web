import { describe, it, expect } from "vitest";
import { createHash } from "node:crypto";
import { sha256Hex } from "../auth/sha256";

/** 用 Node 原生实现作为对照，覆盖任意长度输入。 */
function nativeSha256(data: Uint8Array): string {
  return createHash("sha256").update(data).digest("hex");
}

const encoder = new TextEncoder();

describe("sha256Hex", () => {
  it("matches published SHA-256 test vectors", () => {
    expect(sha256Hex(new Uint8Array())).toBe(
      "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    );
    expect(sha256Hex(encoder.encode("abc"))).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
    );
    expect(sha256Hex(encoder.encode("test"))).toBe(
      "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08"
    );
  });

  // 覆盖单块内、恰好 56 字节需补块、跨块边界、多块等填充边界。
  it.each([0, 1, 55, 56, 57, 63, 64, 65, 119, 120, 127, 128, 129, 1000])(
    "matches native SHA-256 for %i bytes",
    length => {
      const data = Uint8Array.from({ length }, (_, i) => (i * 37 + 11) & 0xff);
      expect(sha256Hex(data)).toBe(nativeSha256(data));
    }
  );

  it("handles arbitrary binary bytes including 0x00 and 0xff", () => {
    const data = new Uint8Array([0, 0xff, 0, 0x80, 0xff, 1, 0x7f]);
    expect(sha256Hex(data)).toBe(nativeSha256(data));
  });

  it("handles UTF-8 multibyte content", () => {
    const data = encoder.encode("轮胎管理 🔐 中文测试");
    expect(sha256Hex(data)).toBe(nativeSha256(data));
  });

  it("handles inputs larger than one block consistently", () => {
    const data = new Uint8Array(1024 * 1024 + 3).fill(0xa5);
    expect(sha256Hex(data)).toBe(nativeSha256(data));
  });
});
