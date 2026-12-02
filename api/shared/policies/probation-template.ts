import { z } from "zod";
import type { Data } from "../types/index.js";

export function hasDepartmentEvaluation(data: Data): boolean {
  return !!(data.probationEvaluationDraft || data.probationEvaluation ||
    data.probationExtensions?.some((extension: any) => extension.evaluation));
}

export const probationTemplateCriteria = [
  {
    label: "Nắm bắt kiến thức công ty, văn hóa, quy trình",
    weight: 1,
    target: "Hiểu và tuân thủ tốt",
  },
  {
    label: "Thực hiện công việc chuyên môn được giao",
    weight: 3,
    target: "Hoàn thành nhiệm vụ đúng hạn, chất lượng",
  },
  {
    label: "Thái độ, tinh thần hợp tác và trách nhiệm",
    weight: 2,
    target: "Chủ động, hợp tác, hỗ trợ đồng nghiệp",
  },
  {
    label: "Tác phong, tuân thủ nội quy và kỷ luật lao động",
    weight: 2,
    target: "Đi làm đúng giờ, tuân thủ quy định",
  },
  {
    label: "Sáng kiến, ý tưởng đóng góp cải tiến",
    weight: 2,
    target: "Có đề xuất, thái độ cầu tiến",
  },
] as const;
export const probationNarrativeFields = [
  ["professionalKnowledge", "Nhóm kiến thức chuyên môn"],
  ["skills", "Nhóm kỹ năng"],
  ["attitude", "Phẩm chất, thái độ, tác phong"],
  ["outstandingAbilities", "Các năng lực nổi bật / vượt trội (nếu có)"],
  ["strengths", "Ưu điểm nổi bật"],
  ["improvements", "Hạn chế cần cải thiện"],
  ["developmentAbility", "Khả năng khắc phục và phát triển"],
  ["teamIntegration", "Khả năng phối hợp, hòa nhập với tập thể"],
  ["futureDirection", "Triển vọng phát triển / Định hướng tương lai"],
  ["trainingSupport", "Đề xuất hỗ trợ hoặc đào tạo thêm (nếu có)"],
  ["salaryProposal", "Mức lương / đề xuất điều chỉnh (nếu có)"],
  ["notes", "Ghi chú khác"],
] as const;
const text = z.string().trim().max(3000);
const requiredText = text.min(1, "Vui lòng nhập nội dung");
const recommendation = z.enum(["pass", "extend", "fail"]);
const employeeInfoSchema = z
  .object({
    name: z.string().trim().max(300),
    birthDate: z.union([z.literal(""), z.string().date()]),
    position: z.string().trim().max(300),
    department: z.string().trim().max(300),
    manager: z.string().trim().max(300),
    probationMonths: z.union([z.literal(""), z.number().finite().min(0).max(120)]),
    probationStart: z.union([z.literal(""), z.string().date()]),
    probationEnd: z.union([z.literal(""), z.string().date()]),
    probationSalary: z.union([z.literal(""), z.number().finite().min(0).max(1e12)]),
  })
  .partial()
  .strict();
export const probationTemplateEvaluationSchema = z
  .object({
    formVersion: z.literal(2),
    employeeInfo: employeeInfoSchema.optional(),
    ratings: z
      .array(
        z
          .object({
            completion: z.enum(["excellent", "good", "average", "yes", "no"]),
            classification: z.string().trim().max(100).optional().default(""),
            score: z.number().finite().min(0).max(10).optional(),
          })
          .strict(),
      )
      .length(5),
    overallRating: z.enum(["Xuất sắc", "Tốt", "Đạt", "Chưa đạt"]),
    professionalKnowledge: requiredText,
    skills: requiredText,
    attitude: requiredText,
    outstandingAbilities: text,
    strengths: requiredText,
    improvements: requiredText,
    developmentAbility: requiredText,
    teamIntegration: requiredText,
    futureDirection: requiredText,
    trainingSupport: text,
    salaryProposal: text,
    notes: text,
    recommendation,
  })
  .strict()
  .superRefine((data, ctx) => {
    const info = data.employeeInfo;
    if (
      info?.probationStart &&
      info.probationEnd &&
      info.probationEnd < info.probationStart
    )
      ctx.addIssue({
        code: "custom",
        path: ["employeeInfo", "probationEnd"],
        message: "Ngày kết thúc phải từ ngày bắt đầu trở đi",
      });
    data.ratings.forEach((rating, i) => {
      if (
        !(i === 4 ? ["yes", "no"] : ["excellent", "good", "average"]).includes(
          rating.completion,
        )
      )
        ctx.addIssue({
          code: "custom",
          path: ["ratings", i, "completion"],
          message: "Mức độ hoàn thành không hợp lệ",
        });
    });
  });
// Drafts accept unfinished fields, but never server metadata or arbitrary keys.
export const probationTemplateDraftSchema = z
  .object({
    ...probationTemplateEvaluationSchema.shape,
    ratings: z
      .array(
        z
          .object({
            completion: z.enum(["", "excellent", "good", "average", "yes", "no"]),
            classification: z.string().trim().max(100).optional().default(""),
            score: z.union([z.literal(""), z.number().finite().min(0).max(10)]).optional(),
          })
          .strict(),
      )
      .length(5),
    overallRating: z.enum(["", "Xuất sắc", "Tốt", "Đạt", "Chưa đạt"]),
    recommendation: z.enum(["", "pass", "extend", "fail"]),
    ...Object.fromEntries(probationNarrativeFields.map(([key]) => [key, text])),
  })
  .strict();
export const probationTemplateHrDraftSchema = z.object({
  formVersion: z.literal(2),
  workAgreement: z.enum(["", "agree", "disagree"]),
  workReason: text,
  competencyAgreement: z.enum(["", "agree", "disagree"]),
  competencyReason: text,
  comments: text,
  recommendation: z.enum(["", "pass", "extend", "fail"]),
}).strict();

export const probationTemplateHrSchema = z
  .object({
    formVersion: z.literal(2),
    workAgreement: z.enum(["agree", "disagree"]),
    workReason: text,
    competencyAgreement: z.enum(["agree", "disagree"]),
    competencyReason: text,
    comments: requiredText,
    recommendation,
  })
  .strict()
  .superRefine((data, ctx) => {
    for (const [choice, reason] of [
      ["workAgreement", "workReason"],
      ["competencyAgreement", "competencyReason"],
    ] as const)
      if (data[choice] === "disagree" && !data[reason])
        ctx.addIssue({
          code: "custom",
          path: [reason],
          message: "Cần nêu lý do / nội dung khác biệt",
        });
  });
export function probationTemplateTotal(data: Data): number | null {
  if (!data.ratings?.length || data.ratings.some((rating: { score?: number }) => typeof rating.score !== "number" || !Number.isFinite(rating.score))) return null;
  return (
    Math.round(
      (data.ratings.reduce(
        (sum: number, rating: { score: number }, i: number) =>
          sum + rating.score * probationTemplateCriteria[i].weight,
        0,
      ) /
        10) *
        100,
    ) / 100
  );
}
export const probationRecommendationLabels: Record<string, string> = {
  pass: "Tiếp nhận chính thức",
  extend: "Gia hạn thời gian hội nhập",
  fail: "Chấm dứt hợp đồng thử việc",
};
export const probationExtensionDecisionSchema = z
  .object({
    outcome: z.literal("extended"),
    reason: requiredText,
    effectiveDate: z.string().date(),
    extensionEnd: z.string().date(),
    confirmed: z.literal(true),
  })
  .strict()
  .refine((data) => data.extensionEnd > data.effectiveDate, {
    path: ["extensionEnd"],
    message: "Ngày kết thúc gia hạn phải sau ngày hiệu lực",
  });
export function probationCurrentDue(offerDue: string, data: Data): string {
  const extension = data.probationExtensions?.at(-1)?.extensionEnd;
  return extension && extension > offerDue ? extension : offerDue;
}
