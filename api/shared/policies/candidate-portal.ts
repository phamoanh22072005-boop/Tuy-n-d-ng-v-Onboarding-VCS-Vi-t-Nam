import type { RecordItem } from "../types/index.js";
export function candidatePortalProjection(candidate: RecordItem, related: RecordItem[]) {
  const own = related.filter((r) => r.data.candidateId === candidate.id);
  return {
    code: candidate.code,
    name: candidate.data.name,
    position: candidate.data.position,
    status: candidate.status,
    interviews: own
      .filter((r) => r.module === "interviews" && r.status !== "Chưa gửi thư mời")
      .map((r) => ({
        code: r.code,
        status: r.status,
        scheduledAt: r.data.scheduledAt,
        format: r.data.format,
        response: r.data.candidateResponse?.answer || "pending",
      })),
    offers: own
      .filter((r) => r.module === "offers" && r.data.offerSentAt)
      .map((r) => ({
        code: r.code,
        startDate: r.data.startDate,
        response: r.data.offerResponse?.answer || "pending",
      })),
    onboarding: own
      .filter((r) => r.module === "onboarding")
      .map((r) => ({
        code: r.code,
        planName: r.data.planName || "",
        status: r.status,
        progress: Number(r.data.progress || 0),
      })),
  };
}
