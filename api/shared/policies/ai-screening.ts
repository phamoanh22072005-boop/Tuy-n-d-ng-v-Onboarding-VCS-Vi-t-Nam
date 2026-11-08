import { z } from "zod";

// Only professional JS fields are eligible. Never fall back to age/gender or
// unrestricted duties/benefits when a JS criterion is absent.
const fields = [
  ["education", "Trình độ học vấn"],
  ["specialty", "Chuyên môn"],
  ["experience", "Kinh nghiệm"],
  ["computer", "Kỹ năng cứng / Tin học"],
  ["softSkills", "Kỹ năng mềm"],
  ["english", "Ngôn ngữ"],
  ["certifications", "Chứng chỉ"],
  ["otherRequirements", "Yêu cầu khác"],
] as const;
export type ScreeningCriterion = { id: string; label: string; requirement: string };
export function canonicalCriteria(data: Record<string, unknown>): ScreeningCriterion[] {
  return fields.flatMap(([id, label]) => {
    const requirement = typeof data[id] === "string" ? data[id].trim() : "";
    return requirement ? [{ id, label, requirement }] : [];
  });
}
export const structuredScreeningInput = z
  .object({
    mode: z.literal("structured"),
    version: z.number().int().positive(),
    jdId: z.string().uuid(),
    jdVersion: z.number().int().positive(),
    consent: z.literal(true),
    evidence: z.string().trim().min(20).max(16000),
    requirements: z.array(z.string().trim().min(1).max(1000)).min(1).max(10),
  })
  .strict();
export function bindCanonicalCriteria(
  data: Record<string, unknown>,
  submitted: string[],
) {
  const criteria = canonicalCriteria(data);
  if (
    !criteria.length ||
    criteria.some((c) => c.requirement.length > 1000) ||
    JSON.stringify(submitted) !== JSON.stringify(criteria.map((c) => c.requirement))
  )
    throw new Error("Reload canonical professional criteria from the selected JD/JS.");
  return criteria;
}
export function screeningComment(
  choice: string,
  requirement?: string,
  fitPercent?: number | null,
): string {
  const context = requirement ? ` Đối với yêu cầu “${requirement}”: ` : "";
  if (choice === "insufficient")
    return `${context}CV chưa mô tả rõ nội dung này. HR nên hỏi thêm về kinh nghiệm hoặc kỹ năng liên quan trước khi kết luận.`.trim();
  if (choice === "conflicting")
    return `${context}Thông tin trong CV chưa đáp ứng yêu cầu. HR nên trao đổi về mức độ hiện tại và khả năng bổ sung của ứng viên.`.trim();
  if (typeof fitPercent !== "number")
    return `${context}CV có thông tin phù hợp với yêu cầu. HR có thể trao đổi thêm về cách ứng viên áp dụng trong công việc.`.trim();
  if (fitPercent >= 88)
    return `${context}Đáp ứng tốt theo thông tin trong CV. HR có thể tập trung trao đổi về kết quả công việc và khả năng áp dụng ở vị trí này.`.trim();
  if (fitPercent >= 63)
    return `${context}Đáp ứng phần lớn yêu cầu. HR nên hỏi thêm về những phần ứng viên có thể tự thực hiện và phần còn cần hỗ trợ.`.trim();
  if (fitPercent >= 38)
    return `${context}Mới đáp ứng một phần yêu cầu. HR nên làm rõ phạm vi kinh nghiệm và mức độ thành thạo trước khi xác nhận.`.trim();
  return `${context}Mức đáp ứng còn hạn chế theo CV. HR nên trao đổi thêm về các công việc đã thực hiện và nhu cầu đào tạo.`.trim();
}
export function evidenceCoverage(items: { choice: string }[]): number | null {
  return items.length
    ? Math.round(
        (100 * items.filter((i) => i.choice === "documented").length) / items.length,
      )
    : null;
}

/** Evidence triage only. Every hiring outcome still requires an HR decision. */
export function screeningRecommendation(
  items: { choice: string; confidence: number; label?: string; requirement: string }[],
) {
  const conflicts = items.filter(
    (item) => item.choice === "conflicting" && item.confidence >= 0.8,
  );
  const uncertain = items.filter(
    (item) =>
      !["documented", "conflicting"].includes(item.choice) || item.confidence < 0.8,
  );
  return {
    status: conflicts.length
      ? "propose_rejection"
      : uncertain.length || !items.length
        ? "needs_review"
        : "documented",
    conflicts,
    uncertain,
  };
}

type SourceRecord = { id: string; version: number; data: Record<string, any> };
// A lossless, versioned canonical fingerprint (not a security token). Explicit
// allowlist excludes AI writes, HR fit, notes, workflow and personal attributes.
export function aiSourceFingerprint(candidate: SourceRecord, jd?: SourceRecord): string {
  const cv = candidate.data.cvFile;
  return (
    "ai-source-v1:" +
    JSON.stringify([
      candidate.id,
      typeof cv === "string" ? cv : (cv?.fileId ?? null),
      ...["position", "school", "specialty", "skills"].map(
        (key) => candidate.data[key] ?? null,
      ),
      jd ? [jd.id, jd.version] : null,
    ])
  );
}
export function aiSourceIsStale(
  saved: { sourceFingerprint?: string } | undefined,
  candidate: SourceRecord,
  jd?: SourceRecord,
): boolean {
  // Old results cannot establish source identity: always request a fresh review.
  return (
    !saved?.sourceFingerprint ||
    saved.sourceFingerprint !== aiSourceFingerprint(candidate, jd)
  );
}
