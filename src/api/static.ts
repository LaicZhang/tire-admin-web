import { http } from "@/utils/http";
import { baseUrlApi } from "./utils";
import type { CommonResult } from "./type";
import type { AxiosProgressEvent } from "axios";

const prefix = "/static";

export interface StaticImageEntity {
  /** 后端仍返回自增 id，但契约以 uid 为准，不要依赖它。 */
  id?: number;
  uid: string;
  type: number;
  /** 内容 SHA-256（64 位小写 hex）。 */
  hash: string;
  ext: string;
  mimetype: string;
  size?: number | null;
  width?: number | null;
  height?: number | null;
  filename?: string;
  desc?: string | null;
  /** 服务端派生：普通图片为 `/uploads/...`，敏感图片为 `null`。 */
  url?: string | null;
  createdAt?: string | null;
  deleteAt?: string | null;
}

export async function checkStaticImageApi(
  hash: string,
  type?: number,
  ext?: string
) {
  const params: Record<string, string | number> = {};
  if (type !== undefined) params.type = type;
  if (ext !== undefined) params.ext = ext;
  return await http.request<CommonResult<StaticImageEntity | null>>(
    "get",
    baseUrlApi(`${prefix}/check/${hash}`),
    {
      params: Object.keys(params).length ? params : undefined
    }
  );
}

export async function uploadStaticImageApi(
  data: FormData,
  onProgress?: (progress: number) => void
) {
  return await http.request<CommonResult<StaticImageEntity>>(
    "post",
    baseUrlApi(prefix),
    {
      data,
      headers: { "Content-Type": "multipart/form-data" },
      onUploadProgress: (progressEvent: AxiosProgressEvent) => {
        if (onProgress && progressEvent.total) {
          const progress = Math.round(
            (progressEvent.loaded * 100) / progressEvent.total
          );
          onProgress(progress);
        }
      }
    }
  );
}

/** 敏感图片：用 StaticImage UID 换取短期签名链接（默认 600s / 敏感 900s）。 */
export async function getStaticImageS4LinkApi(uid: string) {
  return await http.request<CommonResult<string>>(
    "get",
    baseUrlApi(`${prefix}/s4-link/${uid}`)
  );
}

/** PPE-004: self-service avatar bind (path uid accepted for compat, backend uses auth user). */
export async function updateAvatarApi(userUid: string, staticUid: string) {
  return await http.request<CommonResult>(
    "patch",
    baseUrlApi(`/info/avatar/${userUid}/${staticUid}`)
  );
}
