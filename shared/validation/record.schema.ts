import { z } from "zod";
import { moduleMap } from "../modules/index";
import { Data } from "../types/index";

export function dataSchema(module: string, editing = false) {
  const config = moduleMap[module];
  if (!config) throw new Error("Unknown module");
  const shape: Record<string, z.ZodType> = {};
  for (const field of config.fields) {
    if (field.type === "checkbox")
      shape[field.key] = z.boolean().optional().default(false);
    else if (field.type === "number") {
      let s = z.number().finite();
      if (field.min !== undefined) s = s.min(field.min);
      if (field.max !== undefined) s = s.max(field.max);
      if (
        /^(quantity|approvedHeadcount|currentHeadcount|probationMonths|score\d+)$/.test(
          field.key,
        )
      )
        s = s.int("Phải là số nguyên");
      shape[field.key] = field.required ? s : s.optional();
    } else {
      let s = z.string().max(field.type === "textarea" ? 12000 : 500);
      if (field.type !== "password") s = s.trim();
      if (field.required) s = s.min(1, `${field.label} là bắt buộc`);
      if (field.type === "email") s = s.email("Email không hợp lệ");
      if (field.type === "select" && field.options)
        s = s.refine((v) => field.options!.includes(v), "Lựa chọn không hợp lệ");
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
    if (
      module === "candidates" &&
      data.phone &&
      !/^(\+?\d[\d\s.-]{7,18})$/.test(data.phone)
    )
      ctx.addIssue({
        code: "custom",
        path: ["phone"],
        message: "Số điện thoại không hợp lệ",
      });
    if (module === "candidates" && data.birthDate > new Date().toISOString().slice(0, 10))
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
