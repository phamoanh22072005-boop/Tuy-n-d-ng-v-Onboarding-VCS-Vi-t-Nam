import type { Module } from "../types/index.js";
import { f } from "./fields.js";

export const documents: Module = {
  key: "documents",
  label: "Tài liệu hội nhập",
  singular: "tài liệu",
  prefix: "TL",
  description: "Lưu trữ quy trình, hướng dẫn và tài liệu hội nhập theo phiên bản.",
  columns: ["name", "type", "version", "status"],
  states: ["Đang sử dụng", "Ngừng sử dụng"],
  fields: [
    f("name", "Tên tài liệu", { required: true }),
    f("type", "Loại tài liệu", {
      type: "select",
      required: true,
      options: ["Quy trình", "Hướng dẫn", "Chính sách", "Khác"],
    }),
    f("version", "Phiên bản", { required: true }),
    f("fileId", "File tài liệu", { type: "file" }),
    f("description", "Mô tả", { type: "textarea" }),
  ],
};
