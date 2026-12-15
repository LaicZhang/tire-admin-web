import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { getFileContentSha256, getUsernameOfOnlyNumber } from "../security";

// Mock formatTimeOnlyNumber
vi.mock("@/utils/time", () => ({
  formatTimeOnlyNumber: vi.fn(() => "20251228041600")
}));

describe("security utils", () => {
  describe("getFileContentSha256", () => {
    it("should generate sha256 from file content", async () => {
      const file = new File(["test"], "test.png", { type: "image/png" });
      const result = await getFileContentSha256(file);
      expect(result).toBe(
        "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08"
      );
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

    afterEach(() => {
      vi.unstubAllGlobals();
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
