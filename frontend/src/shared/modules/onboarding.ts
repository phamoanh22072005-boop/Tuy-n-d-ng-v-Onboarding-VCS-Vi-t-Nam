import type { Module } from "../types/index.js";
import { f } from "./fields.js";
import { onboardingTasks } from "../constants/index.js";

export const onboarding: Module = {
  key: "onboarding",
  label: "Kế hoạch hội nhập",
  singular: "kế hoạch hội nhập",
  prefix: "HN",
  description:
    "Phân công hoạt động, bàn giao hội nhập và theo dõi đánh giá hội nhập của Trưởng phòng / HR cho nhân viên mới.",
  columns: [
    "planName",
    "name",
    "position",
    "manager",
    "progress",
    "status",
    "probationState",
  ],
  states: ["Đang hội nhập", "Kết thúc hội nhập", "Chưa đạt", "Chấm dứt hội nhập"],
  fields: [
    f("planName", "Tên kế hoạch", { required: true }),
    f("candidateId", "Nhân viên mới", {
      type: "select",
      ref: "candidates",
      required: true,
    }),
    f("manager", "Người quản lý / mentor", { required: true }),
    f("startDate", "Ngày bắt đầu", { type: "date", required: true }),
    f("description", "Mô tả kế hoạch", { type: "textarea" }),
    ...onboardingTasks.flatMap((label, i) => [
      f(`task${i}`, label, {
        type: "checkbox",
        section: "Hoạt động hội nhập",
      }),
      f(`owner${i}`, "Người phụ trách"),
      f(`time${i}`, "Thời gian"),
      f(`place${i}`, "Địa điểm"),
      f(`required${i}`, "Bắt buộc", { type: "checkbox" }),
    ]),
    f("notes", "Đánh giá hội nhập", { type: "textarea" }),
  ],
};
