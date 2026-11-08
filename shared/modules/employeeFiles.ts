import type { Module } from "../types/index.js";
import { f } from "./fields.js";
import { documentChecklist } from "../constants/index.js";

export const employeeFiles: Module = {
  key: "employeeFiles",
  label: "Hồ sơ nhân viên mới",
  singular: "hồ sơ nhân viên",
  prefix: "NV",
  description: "Theo dõi checklist tài liệu trước khi nhân viên gia nhập VCS.",
  columns: ["name", "position", "email", "progress", "status"],
  states: ["Chưa đủ hồ sơ", "Chờ kiểm tra hồ sơ", "Yêu cầu bổ sung", "Đã đủ hồ sơ"],
  fields: [
    f("candidateId", "Ứng viên", {
      type: "select",
      ref: "candidates",
      required: true,
    }),
    ...documentChecklist.map((label, i) =>
      f(`doc${i}`, label, {
        type: "checkbox",
        section: "Checklist tài liệu",
      }),
    ),
    f("notes", "Ghi chú hồ sơ", { type: "textarea" }),
  ],
};
