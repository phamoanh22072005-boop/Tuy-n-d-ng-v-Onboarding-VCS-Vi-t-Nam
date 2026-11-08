import type { Module } from "../types/index.js";
import { f } from "./fields.js";
import { approvalStates } from "../constants/index.js";

export const plans: Module = {
  key: "plans",
  label: "Kế hoạch tuyển dụng",
  singular: "kế hoạch",
  prefix: "KH",
  description: "Lập kế hoạch tuyển dụng từ các đề xuất đã được chấp nhận.",
  columns: ["name", "position", "owner", "endDate", "status"],
  states: approvalStates,
  approval: "DIRECTOR",
  creator: "HR",
  fields: [
    f("name", "Tên kế hoạch", { required: true }),
    f("proposalId", "Đề xuất đã được chấp nhận", {
      type: "select",
      ref: "proposals",
      required: true,
    }),
    f("owner", "Người chịu trách nhiệm", { required: true }),
    f("salary", "Mức lương dự kiến (VNĐ)", {
      type: "number",
      min: 0,
      required: true,
    }),
    f("startDate", "Tuyển dụng từ ngày", { type: "date", required: true }),
    f("endDate", "Tuyển dụng đến ngày", { type: "date", required: true }),
    f("applicationStart", "Nhận hồ sơ từ ngày", { type: "date" }),
    f("applicationEnd", "Nhận hồ sơ đến ngày", { type: "date" }),
    f("method", "Phương thức tuyển dụng", { required: true }),
    f("description", "Mô tả kế hoạch", { type: "textarea" }),
  ],
};
