import { http } from "@/utils/http";
import { baseUrlApi } from "../utils";
import type { CommonResult } from "../type";

const prefix = "/write-off-order";

/** 核销类型 */
export type WriteOffType = "OFFSET" | "BAD_DEBT";

/** 核销单 DTO */
export interface WriteOffOrderDto {
  type: WriteOffType;
  customerId?: string;
  providerId?: string;
  receivableAmount: number;
  payableAmount: number;
  writeOffAmount: number;
  reason?: string;
  remark?: string;
  relatedOrderIds?: string;
}

/** 核销单 */
export interface WriteOffOrder extends WriteOffOrderDto {
  id: number;
  uid: string;
  /** 内部单号（bigint，雪花号），仅用于回退展示与排序 */
  number?: bigint;
  /** 规则单号（WO-YYYYMMDD-NNNN）；存量单为 null，展示时回退到 number */
  docNo?: string | null;
  isApproved: boolean;
  isReversed: boolean;
  operatorId: string;
  auditorId?: string;
  createdAt: string;
  auditAt?: string;
  customer?: { name: string };
  provider?: { name: string };
  operator?: { name: string };
  auditor?: { name: string };
}

/** 获取核销单列表 */
export function getWriteOffList(params?: {
  index?: number;
  type?: string;
  customerId?: string;
  providerId?: string;
  isApproved?: string;
  pageSize?: number;
}) {
  const { index = 1, ...rest } = params ?? {};
  return http.request<CommonResult<{ count: number; list: WriteOffOrder[] }>>(
    "get",
    baseUrlApi(`${prefix}/page/${index}`),
    { params: rest }
  );
}

/** 获取核销单详情 */
export function getWriteOffDetail(uid: string) {
  return http.request<CommonResult<WriteOffOrder>>(
    "get",
    baseUrlApi(`${prefix}/${uid}`)
  );
}

/** 创建核销单 */
export function createWriteOff(data: WriteOffOrderDto) {
  return http.request<CommonResult<WriteOffOrder>>("post", baseUrlApi(prefix), {
    data
  });
}

/** 更新核销单 */
export function updateWriteOff(uid: string, data: Partial<WriteOffOrderDto>) {
  return http.request<CommonResult<WriteOffOrder>>(
    "patch",
    baseUrlApi(`${prefix}/${uid}`),
    { data }
  );
}

/** 审核核销单 */
export function approveWriteOff(uid: string) {
  return http.request<CommonResult<WriteOffOrder>>(
    "post",
    baseUrlApi(`${prefix}/${uid}/approve`)
  );
}

/** 拒绝核销单 */
export function rejectWriteOff(uid: string) {
  return http.request<CommonResult<{ success: boolean }>>(
    "post",
    baseUrlApi(`${prefix}/${uid}/reject`)
  );
}

/** 撤销/红冲核销单 */
export function reverseWriteOff(uid: string) {
  return http.request<CommonResult<WriteOffOrder>>(
    "post",
    baseUrlApi(`${prefix}/${uid}/reverse`)
  );
}

/** 删除核销单 */
export function deleteWriteOff(uid: string) {
  return http.request<CommonResult<{ success: boolean }>>(
    "delete",
    baseUrlApi(`${prefix}/${uid}`)
  );
}
