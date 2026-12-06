import { http } from "../utils/http";
import { baseUrlApi } from "./utils";
import type { CommonResult } from "./type";

const prefix = "/verify/";

/** 与 be-core `VerifyTypeEnum` 对齐（domains/business/verify/verify.enum.ts） */
export const VerifyTypeEnum = {
  LOGIN: 1,
  REGISTER: 2,
  RESET_PASSWORD: 3,
  BIND: 4
} as const;

export type VerifyType = (typeof VerifyTypeEnum)[keyof typeof VerifyTypeEnum];

export async function getVerifyCodeApi(data: {
  code: string;
  phone?: string;
  email?: string;
  type?: VerifyType;
}) {
  return await http.request<CommonResult>("post", baseUrlApi(prefix + "code"), {
    data
  });
}

export async function getCaptchaApi() {
  return await http.request<CommonResult>(
    "get",
    baseUrlApi(prefix + "captcha")
  );
}
