import type { Module } from "../types/index.js";
import { f } from "./fields.js";
import { documentChecklist } from "../constants/index.js";
import { employeeQuestionnaireFields } from "./employee-questionnaire.js";

export const employeeFiles: Module = {
  key: "employeeFiles",
  label: "Hồ sơ nhân viên mới",
  singular: "hồ sơ nhân viên",
  prefix: "NV",
  description: "Thông tin nhân viên mới và checklist tài liệu trước khi gia nhập VCS.",
  columns: ["candidateCode", "name", "submittedCount", "progress", "status"],
  states: ["Chưa đủ hồ sơ", "Chờ kiểm tra hồ sơ", "Yêu cầu bổ sung", "Đã đủ hồ sơ"],
  fields: [
    f("candidateCode", "Mã ứng viên", { readOnly: true }),
    f("name", "Họ và tên ứng viên", { readOnly: true }),
    f("submittedCount", "Số tài liệu đã nộp", { readOnly: true }),
    f("candidateId", "Ứng viên", {
      type: "select",
      ref: "candidates",
      required: true,
    }),
    ...employeeQuestionnaireFields,
    ...documentChecklist.map((label, i) =>
      f(`doc${i + 5}`, label, {
        type: "checkbox",
        readOnly: true,
        section: "Checklist tài liệu",
      }),
    ),
    f("notes", "Ghi chú hồ sơ", { type: "textarea", section: "Checklist tài liệu" }),
  ],
};
