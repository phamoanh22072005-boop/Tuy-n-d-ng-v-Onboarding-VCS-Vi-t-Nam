import type { Module } from "../types/index.js";
import { f } from "./fields.js";
export const permissions: Module = {
  key: "permissions",
  label: "Danh mục quyền",
  singular: "quyền",
  prefix: "PQ",
  description: "Quản lý mã quyền theo chức năng và hành động.",
  columns: ["permissionCode", "name", "moduleKey", "action", "status"],
  states: ["Hoạt động", "Ngừng sử dụng"],
  fields: [
    f("permissionCode", "Mã Permission", { required: true }),
    f("name", "Tên Permission", { required: true }),
    f("moduleKey", "Chức năng", { type: "select", required: true }),
    f("action", "Hành động", {
      type: "select",
      options: ["view", "create", "edit", "delete", "approve"],
      required: true,
    }),
    f("description", "Mô tả", { type: "textarea" }),
  ],
};
