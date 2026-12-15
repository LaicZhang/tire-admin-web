import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  check: vi.fn(),
  upload: vi.fn(),
  s4Link: vi.fn(),
  sha256: vi.fn(async () => "hash-1")
}));

vi.mock("@/api/static", () => ({
  checkStaticImageApi: mocks.check,
  uploadStaticImageApi: mocks.upload,
  getStaticImageS4LinkApi: mocks.s4Link
}));

vi.mock("@/utils/security", () => ({
  getFileContentSha256: mocks.sha256
}));

import {
  resolveSensitiveAttachmentUrl,
  resolveStaticImageUrl,
  uploadStaticImage
} from "../staticImageUpload";

const image = (name = "cover.png") =>
  new File([new Uint8Array([1, 2, 3])], name, { type: "image/png" });

const record = (overrides: Record<string, unknown> = {}) => ({
  uid: "uid-1",
  type: 2,
  hash: "hash-1",
  ext: "png",
  mimetype: "image/png",
  filename: "hash-1.png",
  url: "/uploads/cover/hash-1.png",
  ...overrides
});

describe("uploadStaticImage", () => {
  beforeEach(() => {
    mocks.check.mockReset();
    mocks.upload.mockReset();
    mocks.sha256.mockClear();
  });

  it("reuses an existing record when hash and type both match", async () => {
    mocks.check.mockResolvedValueOnce({
      code: 200,
      msg: "success",
      data: record()
    });

    const result = await uploadStaticImage(image(), { type: 2 });

    expect(result.uid).toBe("uid-1");
    expect(mocks.check).toHaveBeenCalledWith("hash-1", 2, "png");
    expect(mocks.upload).not.toHaveBeenCalled();
  });

  it("does not reuse a record uploaded for another purpose", async () => {
    mocks.check.mockResolvedValueOnce({
      code: 200,
      msg: "success",
      data: record({ type: 1, url: "/uploads/avatar/hash-1.png" })
    });
    mocks.upload.mockResolvedValueOnce({
      code: 200,
      msg: "success",
      data: record()
    });

    const result = await uploadStaticImage(image(), { type: 2 });

    expect(result.uid).toBe("uid-1");
    expect(mocks.upload).toHaveBeenCalledTimes(1);

    const form = mocks.upload.mock.calls[0][0] as FormData;
    expect(form.get("type")).toBe("2");
    expect(form.get("hash")).toBe("hash-1");
    expect(form.get("file")).toBeInstanceOf(File);
    expect(form.get("lastModified")).toBeNull();
    expect(form.get("store")).toBeNull();
  });

  it("falls back to upload when the pre-check fails", async () => {
    mocks.check.mockRejectedValueOnce(new Error("network"));
    mocks.upload.mockResolvedValueOnce({
      code: 200,
      msg: "success",
      data: record()
    });

    const result = await uploadStaticImage(image(), { type: 2 });

    expect(result.uid).toBe("uid-1");
    expect(mocks.upload).toHaveBeenCalledTimes(1);
  });

  it("throws the server message when upload fails", async () => {
    mocks.check.mockResolvedValueOnce({
      code: 200,
      msg: "success",
      data: null
    });
    mocks.upload.mockResolvedValueOnce({
      code: 400,
      msg: "图片格式不支持",
      data: null
    });

    await expect(uploadStaticImage(image(), { type: 2 })).rejects.toThrow(
      "图片格式不支持"
    );
  });
});

describe("resolveSensitiveAttachmentUrl", () => {
  const UID = "0192f3a4-8c34-7d21-9abc-0123456789ab";

  beforeEach(() => {
    mocks.s4Link.mockReset();
  });

  it("exchanges a UID for a signed link", async () => {
    mocks.s4Link.mockResolvedValueOnce({
      code: 200,
      msg: "success",
      data: "https://s4.example/claim/x.png?token=t"
    });
    const url = await resolveSensitiveAttachmentUrl(UID);
    expect(mocks.s4Link).toHaveBeenCalledWith(UID);
    expect(url).toBe("https://s4.example/claim/x.png?token=t");
  });

  it("falls back to the public cover path for legacy hash.ext values", async () => {
    vi.stubEnv("VITE_SERVER_URL", "https://api.example.com/api/v1");
    const url = await resolveSensitiveAttachmentUrl("abc123.png");
    expect(mocks.s4Link).not.toHaveBeenCalled();
    expect(url).toBe("https://api.example.com/uploads/cover/abc123.png");
    vi.unstubAllEnvs();
  });

  it("returns empty string when the signed link fails", async () => {
    mocks.s4Link.mockRejectedValueOnce(new Error("network"));
    expect(await resolveSensitiveAttachmentUrl(UID)).toBe("");
  });
});

describe("resolveStaticImageUrl", () => {
  it("returns empty string for sensitive images without url", () => {
    expect(resolveStaticImageUrl({ url: null })).toBe("");
  });

  it("keeps absolute urls untouched", () => {
    expect(resolveStaticImageUrl({ url: "https://cdn.example/a.png" })).toBe(
      "https://cdn.example/a.png"
    );
  });

  it("strips the api suffix from the configured server url", () => {
    vi.stubEnv("VITE_SERVER_URL", "https://api.example.com/api/v1");
    expect(resolveStaticImageUrl({ url: "/uploads/cover/a.png" })).toBe(
      "https://api.example.com/uploads/cover/a.png"
    );
    vi.unstubAllEnvs();
  });

  it("keeps the relative url when no server url is configured", () => {
    vi.stubEnv("VITE_SERVER_URL", "");
    expect(resolveStaticImageUrl({ url: "/uploads/cover/a.png" })).toBe(
      "/uploads/cover/a.png"
    );
    vi.unstubAllEnvs();
  });
});
