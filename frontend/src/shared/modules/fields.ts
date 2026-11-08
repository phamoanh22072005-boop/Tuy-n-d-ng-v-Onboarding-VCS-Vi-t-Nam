import type { Field } from "../types/index.js";
import { departments } from "../constants/index.js";
export const f = (key: string, label: string, extra: Partial<Field> = {}): Field => ({
  key,
  label,
  ...extra,
});

export const dept = f("department", "Phòng ban", {
  type: "select",
  options: departments,
  required: true,
});

export const position = f("position", "Vị trí tuyển dụng", { required: true });

export const criteria: Field[] = [
  f("age", "Độ tuổi"),
  f("gender", "Giới tính", {
    type: "select",
    options: ["Nam", "Nữ", "Không yêu cầu"],
  }),
  f("education", "Trình độ"),
  f("specialty", "Chuyên môn"),
  f("experience", "Kinh nghiệm"),
  f("english", "Anh ngữ"),
  f("computer", "Tin học"),
  f("softSkills", "Kỹ năng mềm"),
  f("certifications", "Chứng chỉ"),
  f("otherRequirements", "Yêu cầu khác", { type: "textarea" }),
].map((x) => ({ ...x, section: "Tiêu chuẩn tuyển dụng" }));
