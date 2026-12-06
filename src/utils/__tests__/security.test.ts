import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { getFileContentMd5, getUsernameOfOnlyNumber } from "../security";

// Mock formatTimeOnlyNumber
vi.mock("@/utils/time", () => ({
  formatTimeOnlyNumber: vi.fn(() => "20251228041600")
}));

describe("security utils", () => {
  describe("getFileContentMd5", () => {
    it("should generate md5 from file content", async () => {
      const file = new File(["test"], "test.png", { type: "image/png" });
      const result = await getFileContentMd5(file);
      expect(result).toBe("098f6bcd4621d373cade4e832627b4f6");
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
