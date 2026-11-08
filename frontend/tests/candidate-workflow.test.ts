import test from "node:test";
import assert from "node:assert/strict";
import {
  candidateStatuses as s,
  candidateStateLabels,
  candidateTransitions,
  candidateStatusOptions,
  assertCandidateTransition,
  normalizeCandidateStatus,
} from "../src/shared/policies/candidate-workflow";
import { validateRecordStatus } from "../../api/shared/policies/record-status";
import { candidates } from "../../api/shared/modules/candidates";
import {
  evaluationCandidateStatus,
  interviewDecisions,
} from "../../api/shared/policies/interview";
import {
  PIPELINE_STAGES,
  calculateCandidateStats,
} from "../src/features/candidates/lib/candidate-helpers";
import type { RecordItem } from "../src/shared/domain";

test("all 15 diagram states appear exactly once in the Kanban pipeline", () => {
  assert.equal(candidateStateLabels.length, 15);
  const statuses = PIPELINE_STAGES.flatMap((stage) => stage.statuses);
  assert.equal(statuses.length, candidateStateLabels.length);
  assert.deepEqual([...statuses].sort(), [...candidateStateLabels].sort());
});

test("API and status editors accept only the diagram edges and unchanged status", () => {
  for (const from of candidateStateLabels) {
    const options = candidateStatusOptions(from);
    assert.deepEqual(options, [from, ...candidateTransitions[from]]);
    for (const to of candidateStateLabels) {
      if (options.includes(to)) {
        assert.equal(validateRecordStatus(candidates, to, from), to);
      } else {
        assert.throws(
          () => validateRecordStatus(candidates, to, from),
          /Không thể chuyển/,
        );
      }
    }
  }
});

test("screening rejection and interview rejection are separate terminal states", () => {
  assert.deepEqual(candidateStatusOptions(s.screening), [
    s.screening,
    s.waitingInterview,
    s.readyInterview,
    s.cvRejected,
  ]);
  for (const status of [
    s.cvRejected,
    s.interviewFailed,
    s.ended,
    s.terminated,
    s.official,
  ])
    assert.deepEqual(candidateStatusOptions(status), [status]);
  assert.throws(() => assertCandidateTransition(s.cvRejected, s.readyInterview));
});

test("interview evaluations use the three outcome branches from the diagram", () => {
  assert.deepEqual(interviewDecisions.map(evaluationCandidateStatus), [
    s.interviewPassed,
    s.considering,
    s.interviewFailed,
  ]);
});

test("legacy labels map to the corresponding stage without losing candidate records", () => {
  assert.equal(normalizeCandidateStatus("Không phù hợp"), s.cvRejected);
  assert.equal(
    normalizeCandidateStatus("Không đạt yêu cầu phỏng vấn"),
    s.interviewFailed,
  );
  assert.equal(normalizeCandidateStatus("Đạt yêu cầu phỏng vấn"), s.interviewPassed);
  assert.equal(normalizeCandidateStatus("Lên lịch phỏng vấn bổ sung"), s.considering);
  assert.equal(normalizeCandidateStatus("Từ chối phỏng vấn"), s.ended);
});

test("extended onboarding is counted in offer and onboarding statistics", () => {
  const records = candidateStateLabels.map(
    (status) => ({ status, data: {} }) as RecordItem,
  );
  const stats = calculateCandidateStats(records);
  assert.equal(stats.pendingScreening, 2);
  assert.equal(stats.interviewing, 4);
  assert.equal(stats.offeredOrHired, 5);
});
