import type { Module } from "../types/index.js";
import { f, dept, criteria } from "./fields.js";

export const jobDescriptions: Module = {
  key: "jobDescriptions",
  label: "Mô tả công việc JD/JS",
  singular: "mô tả công việc",
  prefix: "JD",
  description: "Quản lý nhiệm vụ, trách nhiệm và tiêu chuẩn của từng vị trí.",
  columns: ["name", "position", "department", "status"],
  states: ["Đang sử dụng", "Ngừng sử dụng"],
  fields: [
    f("name", "Tên bản mô tả", { required: true }),
    f("positionId", "Vị trí tuyển dụng", {
      type: "select",
      ref: "positions",
      required: true,
    }),
    dept,
    f("duties", "Nhiệm vụ", { required: true, type: "textarea" }),
    f("responsibilities", "Trách nhiệm", { type: "textarea" }),
    f("authority", "Quyền hạn và báo cáo", { type: "textarea" }),
    f("benefits", "Lương, thưởng và phúc lợi", { type: "textarea" }),
    f("treatment", "Đãi ngộ", { type: "textarea" }),
    f("workingHours", "Thời gian làm việc", { readOnly: true }),
    ...criteria,
  ],
};
