import { checkStaticImageApi, uploadStaticImageApi } from "@/api/static";
import type { StaticImageEntity } from "@/api/static";
import { getFileContentMd5 } from "@/utils/security";

/** `VITE_SERVER_URL` 可能带 `/api` 或 `/api/v1` 后缀，取源站时要剥掉。 */
const API_ORIGIN_SUFFIX_RE = /\/api(?:\/v\d+)?$/i;
const ABSOLUTE_URL_RE = /^(?:https?:)?\/\//i;

/**
 * 把服务端返回的相对 `url` 补成可直接访问的地址。
 *
 * - 敏感图片 `url` 为 null，返回空串（需走 `s4-link` 换签名链接）。
 * - 开发环境未配置 `VITE_SERVER_URL` 时保持相对路径，由 Vite 代理 `/uploads`。
 */
export function resolveStaticImageUrl(
  image: Pick<StaticImageEntity, "url">
): string {
  const url = String(image.url ?? "").trim();
  if (!url) return "";
  if (ABSOLUTE_URL_RE.test(url)) return url;

  const serverUrl = String(import.meta.env.VITE_SERVER_URL ?? "")
    .trim()
    .replace(/\/+$/, "");
  if (!serverUrl) return url;

  const origin = serverUrl.replace(API_ORIGIN_SUFFIX_RE, "");
  return `${origin}${url.startsWith("/") ? url : `/${url}`}`;
}

export interface UploadStaticImageOptions {
  /** StaticImageTypeEnum 数值。 */
  type: number;
  desc?: string;
  onProgress?: (progress: number) => void;
}

/**
 * 图片上传（含秒传）。
 *
 * 秒传流程：先算内容 MD5 → `GET /static/check/:hash` → 命中且 `type` 一致才复用；
 * 未命中再走 `POST /static`，只传 `file` + `type` + `hash`（hash 供服务端二次校验）。
 *
 * 注意：`check` 只按 `companyId + uploaderId + hash` 命中，不区分 `type`，
 * 因此复用前必须自行比对类型，否则会把封面当头像、把头像当封面用。
 */
export async function uploadStaticImage(
  file: File,
  options: UploadStaticImageOptions
): Promise<StaticImageEntity> {
  const hash = await getFileContentMd5(file);

  try {
    const hit = await checkStaticImageApi(hash);
    if (
      hit.code === 200 &&
      hit.data &&
      Number(hit.data.type) === Number(options.type)
    ) {
      return hit.data;
    }
  } catch {
    // 预检失败（网络 / 权限）不阻塞正常上传
  }

  const formData = new FormData();
  formData.append("file", file);
  formData.append("type", String(options.type));
  formData.append("hash", hash);
  if (options.desc) formData.append("desc", options.desc);

  const res = await uploadStaticImageApi(formData, options.onProgress);
  if (res.code !== 200 || !res.data) {
    throw new Error(res.msg || "上传失败");
  }
  return res.data;
}
