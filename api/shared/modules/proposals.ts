import type { Module } from "../types/index.js";
import { f, dept, criteria } from "./fields.js";
import { approvalStates } from "../constants/index.js";

export const proposals: Module = {
  key: "proposals",
  label: "Đề xuất tuyển dụng",
  singular: "đề xuất",
  prefix: "DX",
  description: "Tiếp nhận nhu cầu nhân sự và phê duyệt đề xuất từ các phòng ban.",
  columns: [
    "name",
    "department",
    "position",
    "quantity",
    "status",
    "approvedAt",
    "approvedBy",
  ],
  states: approvalStates,
  approval: "HR",
  creator: "DEPT_MANAGER",
  fields: [
    f("name", "Tên đề xuất", { required: true }),
    dept,
    f("positionId", "Vị trí tuyển dụng", {
      type: "select",
      ref: "positions",
      required: true,
    }),
    f("otherPosition", "Vị trí tuyển dụng khác"),
    f("reason", "Lý do đề xuất", { required: true, type: "textarea" }),
    f("quantity", "Số lượng tuyển", {
      type: "number",
      required: true,
      min: 1,
      max: 1000,
    }),
    f("neededDate", "Ngày dự kiến cần nhân sự", {
      type: "date",
      required: true,
    }),
    f("approvedHeadcount", "Định biên được phê duyệt", {
      type: "number",
      min: 0,
    }),
    f("currentHeadcount", "Định biên hiện có", { type: "number", min: 0 }),
    ...criteria,
    f("description", "Mô tả công việc", { type: "textarea", required: true }),
    f("workingHours", "Giờ làm việc", {
      type: "select",
      options: ["Giờ hành chính", "Theo ca", "Thỏa thuận"],
      required: true,
    }),
  ],
};
