import { test } from "node:test";
import assert from "node:assert/strict";
import {
  recruitmentProgress,
  jobDraftFromDescription,
  type RecordItem,
} from "../shared/domain.js";
const row = (
  id: string,
  module: string,
  data: Record<string, any>,
  status = "active",
): RecordItem => ({
  id,
  module,
  data,
  status,
  code: id,
  createdBy: 1,
  createdAt: "2026-10-10",
  updatedAt: "2026-10-10",
  version: 1,
});
test("JD draft copies content, keeps job-specific fields outside the copy", () => {
  const draft = jobDraftFromDescription({
    positionId: "position",
    duties: "Duties",
    responsibilities: "Responsibilities",
    benefits: "Benefits",
    treatment: "Treatment",
    experience: "3 years",
    age: "18",
    gender: "Male",
  });
  assert.equal(draft.description, "Duties\nResponsibilities");
  assert.equal(draft.benefits, "Benefits\nTreatment");
  assert.equal(draft.requirements, "3 years");
  assert.equal(draft.endDate, undefined);
});
test("plan funnel uses exact links, deduplicates candidates and distinguishes approval from acceptance", () => {
  const plan = row("plan", "plans", { quantity: 2 });
  const records = [
    row("jd", "jobDescriptions", { planId: "plan" }),
    row("job", "jobs", { jobDescriptionId: "jd" }),
    row("c", "candidates", { jobId: "job" }),
    row("other", "candidates", { position: "same" }),
    row("i1", "interviews", { candidateId: "c" }, "Đã hoàn thành"),
    row("i2", "interviews", { candidateId: "c" }, "Đã hoàn thành"),
    row("offer", "offers", { candidateId: "c" }, "Được chấp nhận"),
  ];
  assert.equal(recruitmentProgress(plan, records).accepted, 0);
  records[6].data.offerSentAt = "2026-10-10";
  records[6].data.offerResponse = { answer: "accepted" };
  const summary = recruitmentProgress(plan, records);
  assert.equal(summary.candidates, 1);
  assert.equal(summary.interviewed, 1);
  assert.equal(summary.accepted, 1);
  assert.equal(summary.remaining, 1);
  assert.equal(summary.percent, 50);
});
