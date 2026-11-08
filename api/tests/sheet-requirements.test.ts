import { test } from "node:test";
import assert from "node:assert/strict";
import {
  can,
  dataSchema,
  inheritReference,
  moduleMap,
  summarizeEvaluations,
  type RecordItem,
} from "../shared/domain.js";

test("manager only has proposal, evaluation and onboarding assessment modules", () => {
  for (const key of [
    "positions",
    "plans",
    "jobDescriptions",
    "jobs",
    "candidates",
    "interviews",
    "offers",
    "employeeFiles",
    "documents",
    "users",
  ])
    assert.equal(can("DEPT_MANAGER", key, "view"), false, key);
  for (const key of ["proposals", "evaluations", "onboarding"])
    assert.equal(can("DEPT_MANAGER", key, "view"), true);
  assert.equal(can("DEPT_MANAGER", "onboarding", "create"), false);
  assert.equal(can("HR", "employeeFiles", "create"), true);
  assert.equal(can("HR", "onboarding", "create"), true);
});

test("plan accepts only ordered salary range and internal/external recruitment", () => {
  const data = {
    name: "Plan",
    proposalId: "proposal",
    owner: "user",
    salaryMin: 11000000,
    salaryMax: 15000000,
    startDate: "2026-10-01",
    endDate: "2026-11-01",
    method: moduleMap.plans.fields.find((f) => f.key === "method")!.options![0],
  };
  assert.equal(dataSchema("plans").safeParse(data).success, true);
  assert.equal(
    dataSchema("plans").safeParse({ ...data, salaryMin: 16000000 }).success,
    false,
  );
  assert.equal(
    dataSchema("plans").safeParse({ ...data, method: "invalid" }).success,
    false,
  );
});

test("offer inherits canonical position but preserves selected department", () => {
  const data = inheritReference(
    "offers",
    { department: "Selected" },
    { name: "Candidate", position: "Engineer", department: "Old", hrReview: "forged" },
  );
  assert.equal(data.department, "Selected");
  assert.equal(data.position, "Engineer");
  assert.equal(data.hrReview, undefined);
});

test("completed interview summaries expose reviewer notes, drafts do not", () => {
  const state = moduleMap.evaluations.states![1];
  const row = {
    id: "evaluation",
    code: "DG-TEST",
    createdBy: 1,
    createdAt: "2026-10-09",
    updatedAt: "2026-10-09",
    module: "evaluations",
    status: state,
    version: 1,
    data: { notes: "Reviewer comment" },
  } as RecordItem;
  assert.equal(summarizeEvaluations([row]).items[0].notes, "Reviewer comment");
  assert.equal(
    summarizeEvaluations([{ ...row, status: moduleMap.evaluations.states![0] }]).count,
    0,
  );
});

