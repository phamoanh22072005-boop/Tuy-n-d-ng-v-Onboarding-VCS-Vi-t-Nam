import type { Module } from "../types/index.js";
import { f, dept } from "./fields.js";

export const jobs: Module = {
  key: "jobs",
  label: "Tin tuyển dụng",
  singular: "tin tuyển dụng",
  prefix: "TD",
  description: "Đăng và quản lý các cơ hội nghề nghiệp trên trang tuyển dụng VCS.",
  columns: ["name", "position", "department", "endDate", "status"],
  states: ["Bản nháp", "Đang đăng tuyển", "Đã đóng"],
  fields: [
    f("name", "Tiêu đề tuyển dụng", { required: true }),
    f("positionId", "Vị trí tuyển dụng", {
      type: "select",
      ref: "positions",
      required: true,
    }),
    dept,
    f("planId", "Kế hoạch tuyển dụng", { type: "select", ref: "plans" }),
    f("jobDescriptionId", "JD/JS", { type: "select", ref: "jobDescriptions" }),
    f("skills", "Kỹ năng yêu cầu (phân cách bằng dấu phẩy)"),
    f("description", "Chi tiết công việc", {
      type: "textarea",
      required: true,
    }),
    f("requirements", "Yêu cầu công việc", {
      type: "textarea",
      required: true,
    }),
    f("benefits", "Quyền lợi", { type: "textarea", required: true }),
    f("salary", "Mức lương hiển thị"),
    f("workingHours", "Thời gian làm việc", { readOnly: true }),
    f("endDate", "Hạn nộp hồ sơ", { type: "date", required: true }),
  ],
};
