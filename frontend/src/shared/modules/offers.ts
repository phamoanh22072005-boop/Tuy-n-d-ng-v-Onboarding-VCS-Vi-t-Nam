import type { Module } from "../types/index.js";
import { f, dept } from "./fields.js";
import { approvalStates } from "../constants/index.js";

export const offers: Module = {
  key: "offers",
  label: "Đề xuất Offer",
  singular: "offer",
  prefix: "OF",
  description: "Đề xuất phúc lợi và trình giám đốc phê duyệt trước khi mời nhận việc.",
  columns: ["name", "position", "salary", "startDate", "status", "offerResponse"],
  states: approvalStates,
  approval: "DIRECTOR",
  creator: "HR",
  fields: [
    f("candidateId", "Ứng viên", {
      type: "select",
      ref: "candidates",
      required: true,
    }),
    f("position", "Vị trí ứng tuyển"),
    dept,
    f("hrReview", "Đánh giá của HR", { type: "textarea" }),
    f("interviewerReview", "Đánh giá của người phỏng vấn", {
      type: "textarea",
    }),
    f("contract", "Loại hợp đồng", {
      type: "select",
      required: true,
      options: ["Toàn thời gian cố định", "Hợp đồng dự án", "Khác"],
    }),
    f("probationMonths", "Thời gian thử việc (tháng)", {
      type: "number",
      min: 0,
      max: 6,
      required: true,
    }),
    f("probationStart", "Thử việc từ ngày", { type: "date", required: true }),
    f("probationEnd", "Thử việc đến ngày", { type: "date" }),
    f("probationSalary", "Lương thử việc Gross (VNĐ)", {
      type: "number",
      min: 0,
      required: true,
    }),
    f("salary", "Lương chính thức Gross (VNĐ)", {
      type: "number",
      min: 0,
      required: true,
    }),
    f("socialInsuranceSalary", "Lương cơ bản đóng BHXH (VNĐ)", {
      type: "number",
      min: 0,
    }),
    f("mealAllowance", "Phụ cấp ăn trưa / đi lại", {
      type: "number",
      min: 0,
    }),
    f("phoneAllowance", "Phụ cấp điện thoại / thiết bị", {
      type: "number",
      min: 0,
    }),
    f("bonus", "Chế độ thưởng / KPI", { type: "textarea" }),
    f("startDate", "Ngày dự kiến nhận việc", {
      type: "date",
      required: true,
    }),
    f("manager", "Người quản lý trực tiếp", { type: "select", required: true }),
    f("responseDeadline", "Hạn phản hồi thư mời", { type: "date" }),
  ],
};
