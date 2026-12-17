import { formatMoneyFromFen } from "@/utils/formatMoney";
import type { WriteOffOrder } from "@/api/business/writeOff";

export const columns: TableColumnList = [
  {
    label: "核销单号",
    prop: "uid",
    minWidth: 180,
    // docNo 优先，存量单回退内部 number / uid；与其余订单口径一致
    formatter: ({ docNo, number, uid }: WriteOffOrder) =>
      docNo || String(number ?? "") || uid
  },
  {
    label: "核销类型",
    prop: "type",
    minWidth: 100,
    formatter: ({ type }: { type: string }) =>
      type === "OFFSET" ? "互抵核销" : "坏账核销"
  },
  {
    label: "客户",
    prop: "customer",
    minWidth: 120,
    formatter: ({ customer }: { customer: { name: string } | null }) =>
      customer?.name || "-"
  },
  {
    label: "供应商",
    prop: "provider",
    minWidth: 120,
    formatter: ({ provider }: { provider: { name: string } | null }) =>
      provider?.name || "-"
  },
  {
    label: "应收金额",
    prop: "receivableAmount",
    minWidth: 110,
    formatter: ({ receivableAmount }: { receivableAmount: number }) =>
      `¥${formatMoneyFromFen(receivableAmount)}`
  },
  {
    label: "应付金额",
    prop: "payableAmount",
    minWidth: 110,
    formatter: ({ payableAmount }: { payableAmount: number }) =>
      `¥${formatMoneyFromFen(payableAmount)}`
  },
  {
    label: "核销金额",
    prop: "writeOffAmount",
    minWidth: 110,
    formatter: ({ writeOffAmount }: { writeOffAmount: number }) =>
      `¥${formatMoneyFromFen(writeOffAmount)}`
  },
  {
    label: "审核状态",
    prop: "isApproved",
    minWidth: 100,
    slot: "status"
  },
  {
    label: "创建时间",
    prop: "createdAt",
    minWidth: 160
  },
  {
    label: "操作",
    fixed: "right",
    width: 200,
    slot: "operation"
  }
];
