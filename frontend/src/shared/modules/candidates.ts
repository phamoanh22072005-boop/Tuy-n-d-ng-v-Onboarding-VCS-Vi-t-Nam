import { candidateStateLabels } from "../policies/candidate-workflow.js";
import type { Module } from "../types/index.js";
import { f, dept, position } from "./fields.js";

export const candidates: Module = {
  key: "candidates",
  label: "Hồ sơ ứng viên",
  singular: "ứng viên",
  prefix: "UV",
  description: "Quản lý hồ sơ, sàng lọc và theo dõi hành trình của từng ứng viên.",
  columns: ["name", "position", "phone", "email", "source", "fit", "status"],
  states: candidateStateLabels,
  fields: [
    f("planId", "Kế hoạch tuyển dụng", { type: "select", ref: "plans" }),
    f("name", "Họ và tên", { required: true }),
    position,
    dept,
    f("phone", "Số điện thoại", { required: true }),
    f("email", "Email", { type: "email", required: true }),
    f("birthDate", "Ngày sinh", { type: "date", required: true }),
    f("gender", "Giới tính", {
      type: "select",
      options: ["Nam", "Nữ"],
      required: true,
    }),
    f("address", "Nơi ở hiện tại", { required: true }),
    f("school", "Trường"),
    f("specialty", "Chuyên ngành"),
    f("skills", "Kỹ năng ứng viên (phân cách bằng dấu phẩy)"),
    f("cvFile", "Hồ sơ ứng tuyển (PDF / DOC / DOCX)", { type: "file" }),
    f("source", "Nguồn hồ sơ", {
      type: "select",
      options: [
        "Website VCS",
        "TopCV",
        "LinkedIn",
        "VietnamWorks",
        "Zalo",
        "Facebook",
        "Giới thiệu nội bộ",
        "Khác",
      ],
    }),
    f("fit", "Mức độ phù hợp do HR đánh giá (%)", {
      type: "number",
      min: 0,
      max: 100,
    }),
    f("notes", "Nhận xét sàng lọc", { type: "textarea" }),
  ],
};
