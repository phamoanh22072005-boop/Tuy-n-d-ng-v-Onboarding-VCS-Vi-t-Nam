import type { Module } from "../types/index.js";
import { f } from "./fields.js";

export const interviews: Module = {
  key: "interviews",
  label: "Lịch phỏng vấn",
  singular: "lịch phỏng vấn",
  prefix: "PV",
  description: "Sắp xếp lịch và điều phối người phỏng vấn với ứng viên.",
  columns: ["name", "position", "scheduledAt", "interviewer", "status"],
  states: [
    "Chưa gửi thư mời",
    "Đã gửi thư mời",
    "Xác nhận tham gia",
    "Đã hoàn thành",
    "Không tham gia",
    "Đã hủy",
  ],
  fields: [
    f("candidateId", "Ứng viên", {
      type: "select",
      ref: "candidates",
      required: true,
    }),
    f("scheduledAt", "Thời gian phỏng vấn", {
      type: "datetime-local",
      required: true,
    }),
    f("interviewer", "Người phỏng vấn", { type: "select", required: true }),
    f("interviewerEmail", "Email người phỏng vấn", {
      type: "email",
      required: true,
    }),
    f("round", "Vòng phỏng vấn", {
      type: "select",
      options: ["Vòng 1", "Vòng 2", "Khác"],
      required: true,
    }),
    f("format", "Hình thức", {
      type: "select",
      options: ["Trực tiếp", "Trực tuyến"],
      required: true,
    }),
    f("meetingUrl", "Link họp (nếu trực tuyến)"),
    f("responseDeadline", "Hạn phản hồi", { type: "datetime-local" }),
    f("ccInterviewer", "CC người phỏng vấn", { type: "checkbox" }),
    f("notes", "Ghi chú", { type: "textarea" }),
  ],
};
