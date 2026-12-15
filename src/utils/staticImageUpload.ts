import {
  checkStaticImageApi,
  getStaticImageS4LinkApi,
  uploadStaticImageApi
} from "@/api/static";
import type { StaticImageEntity } from "@/api/static";
import { getFileContentSha256 } from "@/utils/security";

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

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * 敏感图附件的展示地址解析。
 *
 * - UID（UUID，新契约）：调 `GET /static/s4-link/:uid` 换短期签名链接；
 * - `hash.ext`（存量）：按公开 `/uploads/cover/` 拼接，仅兼容老数据。
 *
 * 解析失败返回空串，调用方跳过该图即可，不阻塞整个列表。
 */
export async function resolveSensitiveAttachmentUrl(
  value: string
): Promise<string> {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) return "";

  if (!UUID_RE.test(trimmed)) {
    const dot = trimmed.lastIndexOf(".");
    if (dot <= 0 || dot === trimmed.length - 1) return "";
    const serverUrl = String(import.meta.env.VITE_SERVER_URL ?? "")
      .trim()
      .replace(/\/+$/, "")
      .replace(API_ORIGIN_SUFFIX_RE, "");
    return `${serverUrl}/uploads/cover/${trimmed}`;
  }

  try {
    const res = await getStaticImageS4LinkApi(trimmed);
    if (res.code !== 200 || !res.data) return "";
    return resolveStaticImageUrl({ url: res.data });
  } catch {
    return "";
  }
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
 * 秒传流程：先算内容 SHA-256 → `GET /static/check/:hash?type=` → 命中即复用；
 * 未命中再走 `POST /static`，只传 `file` + `type` + `hash`（hash 供服务端二次校验）。
 *
 * `check` 传入 `type` 由服务端过滤；本地仍比对一次 type 作为纵深防御，
 * 兼容尚未支持 type 参数的服务端版本，避免把封面当头像复用。
 */
export async function uploadStaticImage(
  file: File,
  options: UploadStaticImageOptions
): Promise<StaticImageEntity> {
  const hash = await getFileContentSha256(file);
  const lastDot = file.name?.lastIndexOf(".") ?? -1;
  const ext =
    lastDot > 0 ? file.name.slice(lastDot + 1).toLowerCase() : undefined;

  try {
    const hit = await checkStaticImageApi(hash, options.type, ext);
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
