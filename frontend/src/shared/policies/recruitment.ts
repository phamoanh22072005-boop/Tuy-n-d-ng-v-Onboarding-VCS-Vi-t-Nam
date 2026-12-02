import type { Data, RecordItem } from "../types/index.js";
import { isAcceptedOffer } from "./offer.js";
import { vietnamToday } from "./probation.js";

export const workingHours = "08:00–17:30 các ngày trong tuần";

export function jobStatus(status: string, endDate: unknown, today = vietnamToday()) {
  return status === "Đang đăng tuyển" && typeof endDate === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(endDate) && endDate < today
    ? "Đã đóng" : status;
}

/** Draft content copied from a selected JD; HR can edit before publishing. */
export function jobDraftFromDescription(jd: Data): Data {
  const requirements = [
    "education",
    "specialty",
    "experience",
    "english",
    "computer",
    "otherRequirements",
  ]
    .map((key) => jd[key])
    .filter(Boolean)
    .join("\n");
  return {
    positionId: jd.positionId || "",
    department: jd.department || "",
    description: [jd.duties, jd.responsibilities, jd.authority]
      .filter(Boolean)
      .join("\n"),
    requirements,
    benefits: [jd.benefits, jd.treatment].filter(Boolean).join("\n"),
    workingHours,
  };
}

/** Exact reference links only: same-position applicants from other plans must not count. */
export function recruitmentProgress(plan: RecordItem, records: RecordItem[]) {
  const descriptions = new Set(
    records
      .filter((r) => r.module === "jobDescriptions" && r.data.planId === plan.id)
      .map((r) => r.id),
  );
  const jobs = records.filter(
    (r) =>
      r.module === "jobs" &&
      (r.data.planId === plan.id || descriptions.has(r.data.jobDescriptionId)),
  );
  const jobIds = new Set(jobs.map((r) => r.id));
  const candidates = records.filter(
    (r) =>
      r.module === "candidates" &&
      (r.data.planId === plan.id || jobIds.has(r.data.jobId)),
  );
  const candidateIds = new Set(candidates.map((r) => r.id));
  const interviews = records.filter(
    (r) =>
      r.module === "interviews" &&
      candidateIds.has(r.data.candidateId) &&
      r.status === "Đã hoàn thành",
  );
  const offers = records.filter(
    (r) => r.module === "offers" && candidateIds.has(r.data.candidateId),
  );
  const accepted = offers.filter((r) => isAcceptedOffer(r));
  const target = Number(plan.data.quantity || 0);
  const hired = new Set(accepted.map((r) => r.data.candidateId)).size;
  return {
    target,
    jobs: jobs.length,
    candidates: candidates.length,
    interviewed: new Set(interviews.map((r) => r.data.candidateId)).size,
    offers: new Set(offers.map((r) => r.data.candidateId)).size,
    accepted: hired,
    remaining: Math.max(0, target - hired),
    percent: target > 0 ? Math.min(100, Math.round((hired / target) * 100)) : 0,
  };
}
