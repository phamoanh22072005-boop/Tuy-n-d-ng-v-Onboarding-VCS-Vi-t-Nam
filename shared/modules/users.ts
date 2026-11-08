import { roles } from "../constants/index.js";
import type { Module } from "../types/index.js";
import { f, dept } from "./fields.js";

export const users: Module = {
  key: "users",
  label: "Tài khoản người dùng",
  singular: "tài khoản",
  prefix: "TK",
  description: "Quản lý tài khoản nội bộ và vai trò truy cập hệ thống.",
  columns: ["name", "email", "department", "role", "status"],
  states: ["Hoạt động", "Khóa"],
  fields: [
    f("username", "Tên đăng nhập", { required: true }),
    f("name", "Họ và tên", { required: true }),
    f("email", "Email", { type: "email", required: true }),
    f("phone", "Số điện thoại"),
    dept,
    f("title", "Chức vụ", {
      type: "select",
      options: [
        "Học việc",
        "Nhân viên",
        "Phó phòng",
        "Trưởng phòng",
        "Phó Giám đốc",
        "Giám đốc",
      ],
    }),
    f("role", "Vai trò", {
      type: "select",
      options: [...roles],
      required: true,
    }),
    f("password", "Mật khẩu (tối thiểu 10 ký tự)", { type: "password" }),
    f("confirmPassword", "Xác nhận mật khẩu", { type: "password" }),
    f("notes", "Ghi chú", { type: "textarea" }),
  ],
};
