import { test } from "node:test";
import assert from "node:assert/strict";
import { applicationPlan } from "../shared/policies/application-plan.js";
import { moduleMap, type RecordItem } from "../shared/domain.js";
const base = { code: "TEST", createdBy: null, createdAt: "2026-10-19", updatedAt: "2026-10-19", version: 1 };
const plan = (id: string, start: string, end: string) => ({ ...base, id, module: "plans", status: "Được chấp nhận", data: { positionId: "position", startDate: start, endDate: end } }) as RecordItem;
const job = { ...base, id: "job", module: "jobs", status: "Đang đăng tuyển", data: { positionId: "position" } } as RecordItem;
test("website campaign assignment respects position, window and explicit posting", () => {
  const old = plan("old", "2026-01-01", "2026-06-30");
  const current = plan("current", "2026-07-01", "2026-12-31");
  const newer = plan("newer", "2026-10-01", "2026-11-30");
  assert.equal(applicationPlan(job, [old, current], "2026-10-19")?.id, "current");
  assert.equal(applicationPlan(job, [current, newer], "2026-10-19")?.id, "newer");
  assert.equal(applicationPlan({ ...job, data: { ...job.data, planId: "current" } }, [current, newer], "2026-10-19")?.id, "current");
  assert.equal(applicationPlan(job, [{ ...current, status: "Bản nháp" }, old], "2026-10-19"), undefined);
  assert.equal(applicationPlan(job, [{ ...current, data: { ...current.data, positionId: "other" } }], "2026-10-19"), undefined);
  assert.equal(applicationPlan(job, [{ ...current, data: { ...current.data, applicationEnd: "2026-10-18" } }], "2026-10-19"), undefined);
});
test("sheet fields: plans omit other position, JD is independent, postings link campaigns", () => {
  assert.equal(moduleMap.plans.fields.some(f => f.key === "otherPosition"), false);
  assert.equal(moduleMap.jobDescriptions.fields.some(f => f.key === "planId"), false);
  const fields = moduleMap.jobDescriptions.fields.map(f => f.key);
  assert.equal(fields.indexOf("treatment"), fields.indexOf("benefits") + 1);
  assert.equal(moduleMap.jobs.fields.find(f => f.key === "planId")?.ref, "plans");
});
