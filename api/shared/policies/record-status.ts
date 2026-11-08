import { assertCandidateTransition } from "./candidate-workflow.js";
import type { Module } from "../types/index.js";

/** Explicit status policy: API callers cannot claim mail was delivered. */
export function validateRecordStatus(
  config: Module,
  requested: unknown,
  fallback: string,
): string {
  if (
    requested !== undefined &&
    (typeof requested !== "string" || !config.states?.includes(requested))
  ) {
    throw new Error("Trạng thái không hợp lệ.");
  }
  if (config.approval) return fallback;
  const status = typeof requested === "string" ? requested : fallback;
  if (config.key === "interviews" && status === "Đã gửi thư mời" && fallback !== status) {
    throw new Error("Chỉ chuyển sang Đã gửi thư mời sau khi gửi email thành công.");
  }
  if (
    config.key === "interviews" &&
    ["Đã hoàn thành", "Đã hủy", "Không tham gia"].includes(fallback) &&
    status !== fallback
  )
    throw new Error("Lịch đã kết thúc không thể mở lại. Hãy tạo lịch mới.");
  if (config.key === "candidates") assertCandidateTransition(fallback, status);
  return status;
}
