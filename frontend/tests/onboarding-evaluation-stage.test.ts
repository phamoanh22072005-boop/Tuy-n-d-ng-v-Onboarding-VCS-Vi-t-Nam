import { test } from "node:test";
import assert from "node:assert/strict";
import { onboardingEvaluationStage, onboardingEvaluationStages } from "../src/features/probation/lib/evaluation-stage";

test("a full sheet without employee self-reports advances from submitted to HR-concluded", () => {
  const data: any = { probationEvaluation: { formVersion: 2, at: "sent", version: 1, reportCount: 0 } };
  assert.equal(onboardingEvaluationStage(data), "pending");
  data.probationHrAssessment = { reportCount: 0, departmentEvaluatedAt: "sent", departmentEvaluationVersion: 1 };
  assert.equal(onboardingEvaluationStage(data), "concluded");
});

test("assessment has exactly manager draft, pending conclusion and concluded statuses", () => {
  assert.deepEqual(Object.values(onboardingEvaluationStages), ["Nháp", "Chờ kết luận", "Đã kết luận"]);
  const data: any = {};
  assert.equal(onboardingEvaluationStage(data), "draft");
  data.probationWorkflowVersion = 1;
  assert.equal(onboardingEvaluationStage(data), "draft");
  data.probationReports = [{}];
  assert.equal(onboardingEvaluationStage(data), "draft");
  data.probationEvaluation = { reportCount: 1, at: "evaluated", version: 2 };
  assert.equal(onboardingEvaluationStage(data), "pending");
  data.probationHrAssessment = {
    reportCount: 1,
    departmentEvaluatedAt: "evaluated",
    departmentEvaluationVersion: 2,
  };
  assert.equal(onboardingEvaluationStage(data), "concluded");
  data.probationEvaluation.version = 3;
  assert.equal(onboardingEvaluationStage(data), "pending");
  data.probationReports.push({});
  assert.equal(onboardingEvaluationStage(data), "pending");
  data.probationExtensions = [{ reportCount: 2 }];
  assert.equal(onboardingEvaluationStage(data), "pending");
  data.probationDecision = { outcome: "official" };
  assert.equal(onboardingEvaluationStage(data), "concluded");
});

test("legacy HR drafts never create another assessment status or silently become conclusions", () => {
  const data: any = { probationHrAssessmentDraft: { comments: "Preserved legacy comment" } };
  assert.equal(onboardingEvaluationStage(data), "draft");
  data.probationEvaluation = { at: "sent", version: 1, reportCount: 1 };
  assert.equal(onboardingEvaluationStage(data), "pending");
});
