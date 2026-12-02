import type { Module } from "../types/index.js";
import { f } from "./fields.js";
import { evaluationCriteria } from "../constants/index.js";

export const evaluations: Module = {
  key: "evaluations",
  label: "Đánh giá ứng viên",
  singular: "phiếu đánh giá",
  prefix: "DG",
  description: "Đánh giá 15 tiêu chí theo thang điểm 1–5. Tổng điểm tối đa 75.",
  columns: ["name", "position", "interviewer", "interviewerTitle", "totalScore"],
  states: ["Bản nháp", "Đã hoàn thành"],
  fields: [
    f("candidateId", "Ứng viên", {
      type: "select",
      ref: "candidates",
      required: true,
    }),
    f("interviewId", "Lịch phỏng vấn đã hoàn thành", {
      type: "select",
      ref: "interviews",
      required: true,
    }),
    f("interviewer", "Người phỏng vấn", { required: true }),
    f("candidateCode", "Mã ứng viên", { readOnly: true }),
    f("interviewerTitle", "Chức vụ", { readOnly: true }),
    f("scheduledAt", "Thời gian phỏng vấn", { type: "datetime-local", readOnly: true }),
    f("format", "Hình thức phỏng vấn", { readOnly: true }),
    f("round", "Vòng phỏng vấn", {
      type: "select",
      options: ["Vòng 1", "Vòng 2", "Khác"],
      required: true,
    }),
    ...evaluationCriteria.flatMap((label, i) => {
      const section =
        i < 5
          ? "Kiến thức & năng lực chuyên môn"
          : i < 10
            ? "Kỹ năng"
            : "Thái độ & phù hợp";
      return [
        f(`score${i}`, label, {
          type: "number",
          required: true,
          min: 1,
          max: 5,
          section,
        }),
        f(`criterionNote${i}`, `Ghi chú: ${label}`, { type: "textarea", section }),
      ];
    }),
    f("notes", "Nhận xét của người phỏng vấn", {
      type: "textarea",
      required: true,
    }),
    f("result", "Đánh giá chung", {
      type: "select",
      required: true,
      options: [
        "Phù hợp – Đề xuất tuyển dụng",
        "Cân nhắc – Đánh giá thêm",
        "Chưa phù hợp – Không đề xuất tuyển dụng",
      ],
    }),
  ],
};
