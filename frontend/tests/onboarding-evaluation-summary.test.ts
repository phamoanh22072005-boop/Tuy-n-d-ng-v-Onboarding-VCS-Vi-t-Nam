import test from "node:test";
import assert from "node:assert/strict";
import type { RecordItem } from "../src/shared/domain";
import { onboardingEvaluationSummary } from "../src/features/probation/lib/evaluation-summary";

const plan = (data: Record<string, any>) => ({ data }) as RecordItem;
const department = {
  recommendation: "pass",
  reportCount: 1,
  at: "evaluated",
  version: 2,
};
const current = {
  probationWorkflowVersion: 1,
  probationReports: [{}],
  probationEvaluation: department,
};
const hr = {
  recommendation: "extend",
  reportCount: 1,
  departmentEvaluatedAt: "evaluated",
  departmentEvaluationVersion: 2,
};

test("onboarding charts count every current workflow stage once and keep department and HR recommendations independent", () => {
  const summary = onboardingEvaluationSummary([
    plan({}),
    plan({ probationWorkflowVersion: 1 }),
    plan({
      probationWorkflowVersion: 1,
      probationReports: [{}],
      probationEvaluationDraft: { recommendation: "fail" },
    }),
    plan(current),
    plan({ ...current, probationHrAssessment: hr }),
    plan({ probationDecision: { outcome: "official" } }),
  ]);
  assert.deepEqual(
    summary.stages.map((item) => item.count),
    [3, 1, 2],
  );
  assert.deepEqual(
    summary.recommendations.map(({ department, hr }) => [department, hr]),
    [
      [2, 0],
      [0, 1],
      [0, 0],
    ],
  );
});

test("charts exclude draft and stale assessments after new reports, department revisions and extensions", () => {
  const summary = onboardingEvaluationSummary([
    plan({ ...current, probationReports: [{}, {}], probationHrAssessment: hr }),
    plan({ ...current, probationHrAssessmentDraft: hr }),
    plan({
      ...current,
      probationEvaluation: { ...department, version: 3 },
      probationHrAssessment: hr,
    }),
    plan({
      ...current,
      probationExtensions: [{ reportCount: 1 }],
      probationHrAssessment: hr,
    }),
  ]);
  assert.deepEqual(
    summary.recommendations.map(({ department, hr }) => [department, hr]),
    [
      [2, 0],
      [0, 0],
      [0, 0],
    ],
  );
  assert.equal(
    summary.stages.reduce((sum, item) => sum + item.count, 0),
    4,
  );
});

test("empty chart data stays zero rather than introducing demonstration counts", () => {
  const summary = onboardingEvaluationSummary([]);
  assert.ok(summary.stages.every((item) => item.count === 0));
  assert.ok(
    summary.recommendations.every((item) => item.department === 0 && item.hr === 0),
  );
});
