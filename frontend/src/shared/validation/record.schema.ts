import { z } from "zod";
import { moduleMap } from "../modules/index";
import { Data } from "../types/index";

export function dataSchema(module: string, editing = false) {
  const config = moduleMap[module];
  if (!config) throw new Error("Unknown module");
  const shape: Record<string, z.ZodType> = {};
  for (const field of config.fields) {
    if (field.readOnly) {
      if (module === "employeeFiles") continue;
      shape[field.key] = z.unknown().optional();
      continue;
    }
    if (field.type === "multiselect") {
      const item = z
        .string()
        .trim()
        .min(1)
        .max(500)
        .refine(
          (value) => !field.options || field.options.includes(value),
          "Lựa chọn không hợp lệ",
        );
      let values = z.array(item).max(100);
      if (field.required) values = values.min(1, `${field.label} là bắt buộc`);
      const unique = values.refine(
        (items) => new Set(items).size === items.length,
        "Không được chọn trùng lựa chọn",
      );
      shape[field.key] = field.required ? unique : unique.optional().default([]);
    } else if (field.type === "checkbox")
      shape[field.key] = z.boolean().optional().default(false);
    else if (field.type === "number") {
      let s = z.number().finite();
      if (field.min !== undefined) s = s.min(field.min);
      if (field.max !== undefined) s = s.max(field.max);
      if (
        /^(quantity|approvedHeadcount|currentHeadcount|probationMonths|score\d+)$/.test(
          field.key,
        ) ||
        (module === "employeeFiles" && /Year$/.test(field.key))
      )
        s = s.int("Phải là số nguyên");
      shape[field.key] = field.required
        ? s
        : module === "employeeFiles"
          ? s.nullable().optional()
          : s.optional();
    } else {
      let s = z.string().max(field.type === "textarea" ? 12000 : 500);
      if (field.type !== "password") s = s.trim();
      if (field.required) s = s.min(1, `${field.label} là bắt buộc`);
      if (field.type === "email") s = s.email("Email không hợp lệ");
      if (field.type === "select" && field.options && !field.allowCustom)
        s = s.refine((v) => field.options!.includes(v), "Lựa chọn không hợp lệ");
      if (field.allowCustom)
        s = s.refine((v) => !/^Khác\s*:?\s*$/i.test(v), "Vui lòng ghi rõ nội dung khác");
      if (field.type === "date")
        s = s.refine(
          (v) =>
            !v ||
            (/^\d{4}-\d{2}-\d{2}$/.test(v) &&
              !isNaN(Date.parse(v)) &&
              new Date(v).toISOString().slice(0, 10) === v),
          "Ngày không hợp lệ",
        );
      if (field.type === "datetime-local")
        s = s.refine((v) => !v || !isNaN(Date.parse(v)), "Thời gian không hợp lệ");
      shape[field.key] = field.required ? s : z.union([s, z.literal("")]).optional();
    }
  }
  return z.object(shape).superRefine((d, ctx) => {
    const data = d as Data;
    for (const [a, b] of [
      ["startDate", "endDate"],
      ["applicationStart", "applicationEnd"],
      ["probationStart", "probationEnd"],
    ])
      if (data[a] && data[b] && data[a] > data[b])
        ctx.addIssue({
          code: "custom",
          path: [b],
          message: "Ngày kết thúc phải sau ngày bắt đầu",
        });
    if (module === "plans" && data.salaryMin > data.salaryMax)
      ctx.addIssue({
        code: "custom",
        path: ["salaryMax"],
        message: "Mức lương đến phải lớn hơn hoặc bằng mức lương từ",
      });
    if (
      ["candidates", "employeeFiles"].includes(module) &&
      data[module === "employeeFiles" ? "personalPhone" : "phone"] &&
      !/^(\+?\d[\d\s.-]{7,18})$/.test(
        data[module === "employeeFiles" ? "personalPhone" : "phone"],
      )
    )
      ctx.addIssue({
        code: "custom",
        path: [module === "employeeFiles" ? "personalPhone" : "phone"],
        message: "Số điện thoại không hợp lệ",
      });
    if (
      ["candidates", "employeeFiles"].includes(module) &&
      data.birthDate > new Date().toISOString().slice(0, 10)
    )
      ctx.addIssue({
        code: "custom",
        path: ["birthDate"],
        message: "Ngày sinh không được trong tương lai",
      });
    if (module === "users") {
      if ((!editing && !data.password) || (data.password && data.password.length < 10))
        ctx.addIssue({
          code: "custom",
          path: ["password"],
          message: "Mật khẩu cần ít nhất 10 ký tự",
        });
      if (data.password !== data.confirmPassword)
        ctx.addIssue({
          code: "custom",
          path: ["confirmPassword"],
          message: "Mật khẩu không trùng khớp",
        });
    }
  });
}
