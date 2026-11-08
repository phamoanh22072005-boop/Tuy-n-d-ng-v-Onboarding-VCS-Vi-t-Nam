import type { Module } from "../types/index.js";
import { f } from "./fields.js";
import { proposals } from "./proposals.js";
import { approvalStates } from "../constants/index.js";

export const plans: Module = {
  key: "plans",
  label: "Kế hoạch tuyển dụng",
  singular: "kế hoạch",
  prefix: "KH",
  description: "Lập kế hoạch tuyển dụng từ các đề xuất đã được chấp nhận.",
  columns: ["name", "position", "owner", "endDate", "status", "approvedAt", "approvedBy"],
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
    f("proposalName", "Tên đề xuất", { readOnly: true }),
    f("department", "Phòng ban", { readOnly: true }),
    f("executionPeriod", "Thời gian thực hiện"),
    f("owner", "Người chịu trách nhiệm", { type: "select", required: true }),
    f("salaryMin", "Mức lương dự kiến từ (VNĐ)", {
      type: "number",
      min: 0,
      required: true,
    }),
    f("salaryMax", "Mức lương dự kiến đến (VNĐ)", {
      type: "number",
      min: 0,
      required: true,
    }),
    f("startDate", "Tuyển dụng từ ngày", { type: "date", required: true }),
    f("endDate", "Tuyển dụng đến ngày", { type: "date", required: true }),
    f("applicationStart", "Nhận hồ sơ từ ngày", { type: "date" }),
    f("applicationEnd", "Nhận hồ sơ đến ngày", { type: "date" }),
    f("method", "Phương thức tuyển dụng", {
      type: "select",
      options: ["Nội bộ", "Bên ngoài"],
      required: true,
    }),
    f("planNotes", "Ghi chú kế hoạch", { type: "textarea" }),
    ...proposals.fields
      .filter((field) => !["name", "department", "positionId", "otherPosition"].includes(field.key))
      .map((field) => ({
        ...field,
        required: false,
        readOnly: true,
        section: "Thông tin từ đề xuất",
      })),
    f("position", "Vị trí cần tuyển", { readOnly: true }),
  ],
};
