import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { createHash } from "node:crypto";
import { getFileContentSha256, getUsernameOfOnlyNumber } from "../security";

const SHA256_OF_TEST =
  "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08";
const SHA256_OF_EMPTY =
  "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";

// Mock formatTimeOnlyNumber
vi.mock("@/utils/time", () => ({
  formatTimeOnlyNumber: vi.fn(() => "20251228041600")
}));

describe("security utils", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe("getFileContentSha256", () => {
    it("should generate sha256 from file content", async () => {
      const file = new File(["test"], "test.png", { type: "image/png" });
      const result = await getFileContentSha256(file);
      expect(result).toBe(SHA256_OF_TEST);
    });

    it("uses native Web Crypto when available", async () => {
      const digestBytes = createHash("sha256").update("test").digest();
      const buffer = digestBytes.buffer.slice(
        digestBytes.byteOffset,
        digestBytes.byteOffset + digestBytes.byteLength
      );
      const digest = vi.fn(async () => buffer);
      vi.stubGlobal("crypto", { subtle: { digest } });

      const file = new File(["test"], "test.png", { type: "image/png" });
      expect(await getFileContentSha256(file)).toBe(SHA256_OF_TEST);
      expect(digest).toHaveBeenCalledWith("SHA-256", expect.any(ArrayBuffer));
    });

    it("accepts a Uint8Array digest from Web Crypto", async () => {
      const digestBytes = createHash("sha256").update("test").digest();
      const digest = vi.fn(async () => digestBytes);
      vi.stubGlobal("crypto", { subtle: { digest } });

      const file = new File(["test"], "test.png", { type: "image/png" });
      expect(await getFileContentSha256(file)).toBe(SHA256_OF_TEST);
    });

    it("falls back to pure JS when crypto.subtle is unavailable", async () => {
      vi.stubGlobal("crypto", { getRandomValues: vi.fn() });

      const file = new File(["test"], "test.png", { type: "image/png" });
      expect(await getFileContentSha256(file)).toBe(SHA256_OF_TEST);
    });

    it("falls back to pure JS when subtle.digest throws", async () => {
      const digest = vi.fn(async () => {
        throw new Error("subtle unavailable");
      });
      vi.stubGlobal("crypto", { subtle: { digest } });

      const file = new File(["test"], "test.png", { type: "image/png" });
      expect(await getFileContentSha256(file)).toBe(SHA256_OF_TEST);
      expect(digest).toHaveBeenCalledOnce();
    });

    it("hashes an empty file", async () => {
      const file = new File([], "empty.png", { type: "image/png" });
      expect(await getFileContentSha256(file)).toBe(SHA256_OF_EMPTY);
    });

    it("hashes UTF-8 content consistently", async () => {
      const content = "轮胎管理 🔐 中文测试";
      const expected = createHash("sha256").update(content).digest("hex");
      const file = new File([content], "utf8.png", { type: "image/png" });
      expect(await getFileContentSha256(file)).toBe(expected);
    });
  });

  describe("getUsernameOfOnlyNumber", () => {
    beforeEach(() => {
      // Mock crypto.getRandomValues
      const mockGetRandomValues = vi.fn((arr: Uint32Array) => {
        arr[0] = 42;
        return arr;
      });
      vi.stubGlobal("crypto", { getRandomValues: mockGetRandomValues });
    });

    it("should return timestamp + random number", () => {
      const result = getUsernameOfOnlyNumber();
      expect(result).toBe("2025122804160042");
    });

    it("should return string containing only numbers", () => {
      const result = getUsernameOfOnlyNumber();
      expect(/^\d+$/.test(result)).toBe(true);
    });
  });
});
