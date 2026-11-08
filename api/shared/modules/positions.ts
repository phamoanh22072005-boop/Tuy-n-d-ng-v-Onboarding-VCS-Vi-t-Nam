import type { Module } from "../types/index.js";
import { f, dept } from "./fields.js";

export const positions: Module = {
  key: "positions",
  label: "Vị trí tuyển dụng",
  singular: "vị trí",
  prefix: "VT",
  description: "Danh mục vị trí tuyển dụng theo phòng ban và cấp bậc.",
  columns: ["name", "department", "level", "status"],
  states: ["Đang sử dụng", "Ngừng sử dụng"],
  fields: [
    f("name", "Tên vị trí", { required: true }),
    dept,
    f("level", "Cấp bậc", {
      type: "select",
      options: [
        "Học việc",
        "Nhân viên",
        "Phó phòng",
        "Trưởng phòng",
        "Phó Giám đốc",
        "Giám đốc",
      ],
      required: true,
    }),
  ],
};
