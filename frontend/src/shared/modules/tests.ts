import type { Module } from "../types/index.js";
import { f } from "./fields.js";

export const tests: Module = {
  key: "tests",
  label: "Quản lý bài test",
  singular: "bài test",
  prefix: "BT",
  description: "Quản lý nội dung bài test theo vị trí tuyển dụng và phiên bản.",
  columns: ["code", "name", "positionIds", "version", "status", "fileId"],
  states: ["Đang sử dụng", "Ngừng sử dụng"],
  fields: [
    f("name", "Tên bài test", { required: true }),
    f("positionIds", "Vị trí", {
      type: "multiselect",
      ref: "positions",
      required: true,
    }),
    f("fileId", "File nội dung", { type: "file", required: true }),
    f("version", "Phiên bản", { required: true }),
  ],
};
