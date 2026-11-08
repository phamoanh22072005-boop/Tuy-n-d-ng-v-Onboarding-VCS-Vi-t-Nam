import { test } from "node:test";
import assert from "node:assert/strict";
import { onboardingEvaluationStage } from "../src/features/probation/lib/evaluation-stage";

test("evaluation work queue follows current department and HR assessments, new reports and extensions", () => {
  const data: any = {};
  assert.equal(onboardingEvaluationStage(data), "inactive");
  data.probationWorkflowVersion = 1;
  assert.equal(onboardingEvaluationStage(data), "report");
  data.probationReports = [{}];
  assert.equal(onboardingEvaluationStage(data), "department");
  data.probationEvaluation = { reportCount: 1, at: "evaluated", version: 2 };
  assert.equal(onboardingEvaluationStage(data), "hr");
  data.probationHrAssessment = {
    reportCount: 1,
    departmentEvaluatedAt: "evaluated",
    departmentEvaluationVersion: 2,
  };
  assert.equal(onboardingEvaluationStage(data), "decision");
  data.probationEvaluation.version = 3;
  assert.equal(onboardingEvaluationStage(data), "hr");
  data.probationReports.push({});
  assert.equal(onboardingEvaluationStage(data), "department");
  data.probationExtensions = [{ reportCount: 2 }];
  assert.equal(onboardingEvaluationStage(data), "report");
  data.probationDecision = { outcome: "official" };
  assert.equal(onboardingEvaluationStage(data), "decided");
});
