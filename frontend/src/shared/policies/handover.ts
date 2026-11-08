import { z } from "zod";
import type { Data } from "../types/index.js";
export const handoverKinds = ["equipment", "account"] as const;
export type HandoverKind = (typeof handoverKinds)[number];
export const handoverLabels: Record<HandoverKind, string> = {
  equipment: "Thiết bị",
  account: "Tài khoản làm việc",
};
export const handoverStatusLabels = {
  planned: "Chờ bàn giao",
  delivered: "Đã bàn giao – Chờ xác nhận nhận",
  received: "Đã ghi nhận nhận bàn giao",
};
export const handoverDraftSchema = z
  .object({
    description: z.string().trim().min(1, "Cần mô tả nội dung bàn giao").max(2000),
    reference: z
      .string()
      .trim()
      .min(1, "Cần mã tài sản hoặc định danh tài khoản")
      .max(300),
    owner: z.string().trim().min(1, "Cần người phụ trách bàn giao").max(150),
    recipient: z.string().trim().min(1, "Cần người nhận bàn giao").max(150),
    notes: z.string().trim().max(2000).optional().default(""),
  })
  .strict();
export type HandoverDraft = z.infer<typeof handoverDraftSchema>;
export type HandoverDraftInput = z.input<typeof handoverDraftSchema>;
export interface HandoverItem extends HandoverDraft {
  status: "planned" | "delivered" | "received";
  deliveredAt?: string;
  deliveredBy?: string;
  receivedAt?: string;
  recordedBy?: string;
  receiptNote?: string;
}
export function handoverComplete(data: Data): boolean {
  return handoverKinds.every((kind) => data.handovers?.[kind]?.status === "received");
}
export function handoverProgress(data: Data): number {
  return (
    handoverKinds.filter((kind) => data.handovers?.[kind]?.status === "received").length *
    50
  );
}
/** Receiving equipment is no longer a client-controlled checklist in the new workflow. */
export function deriveHandover(data: Data): Data {
  if (data.handoverWorkflowVersion !== 1) return data;
  const next: Data = {
    ...data,
    task1: data.handovers?.equipment?.status === "received",
    handoverProgress: handoverProgress(data),
  };
  return {
    ...next,
    progress: [0, 1, 2, 3].filter((index) => next[`task${index}`]).length * 25,
  };
}
