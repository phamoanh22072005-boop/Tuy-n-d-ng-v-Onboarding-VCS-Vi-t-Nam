import { test } from "node:test";
import assert from "node:assert/strict";
import {
  probationEvaluationSchema,
  probationKpiSummary,
  publicProbation,
} from "../shared/domain.js";
const evaluation = {
  score0: 3,
  score1: 3,
  score2: 3,
  score3: 3,
  strengths: "Good",
  improvements: "Improve",
  recommendation: "pass",
};
const kpi = {
  task: "Task",
  target: "Target",
  weight: 100,
  result: "Result",
  completion: 80,
  notes: "Comment",
};
test("KPI validation preserves legacy evaluation and checks weights/results", () => {
  assert.equal(probationEvaluationSchema.safeParse(evaluation).success, true);
  assert.equal(
    probationEvaluationSchema.safeParse({ ...evaluation, kpis: [kpi] }).success,
    true,
  );
  for (const invalid of [
    { ...kpi, weight: 50 },
    { ...kpi, completion: 101 },
    { ...kpi, result: " " },
    { ...kpi, weight: NaN },
  ])
    assert.equal(
      probationEvaluationSchema.safeParse({ ...evaluation, kpis: [invalid] }).success,
      false,
    );
  assert.equal(
    probationEvaluationSchema.safeParse({ ...evaluation, kpis: Array(31).fill(kpi) })
      .success,
    false,
  );
});
test("weighted KPI completion is a calculation, not an automatic hiring decision", () => {
  assert.equal(
    probationKpiSummary([
      { ...kpi, weight: 60, completion: 100 },
      { ...kpi, weight: 40, completion: 50 },
    ]).weightedCompletion,
    80,
  );
  assert.equal(probationKpiSummary([]).weightedCompletion, null);
  const publicData = publicProbation(
    {
      name: "Employee",
      probationEvaluation: { ...evaluation, kpis: [kpi] },
      probationReports: [],
    },
    "HN",
  );
  assert.equal(JSON.stringify(publicData).includes("Comment"), false);
});
