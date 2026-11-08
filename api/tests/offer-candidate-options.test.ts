import test from "node:test";
import assert from "node:assert/strict";
import {
  evaluationFingerprint,
  isOfferEligible,
} from "../modules/interviews/evaluation.service.js";
import {
  interviewDecisions,
  summarizeEvaluations,
  type RecordItem,
} from "../shared/domain.js";

test("offer choices require a current suitable HR conclusion, not status or a historical positive evaluation", () => {
  const candidate = {
    createdBy: 1,
    createdAt: "2026-11-05T00:00:00Z",
    updatedAt: "2026-11-05T00:00:00Z",
    id: "candidate",
    module: "candidates",
    code: "UV-1",
    status: "Phù hợp",
    version: 1,
    data: { position: "Engineer", positionId: "position-1" },
  } as RecordItem;
  const evaluation = {
    createdBy: 1,
    createdAt: "2026-11-05T00:00:00Z",
    updatedAt: "2026-11-05T00:00:00Z",
    id: "evaluation",
    module: "evaluations",
    code: "DG-1",
    status: "Đã hoàn thành",
    version: 1,
    data: { candidateId: candidate.id, result: interviewDecisions[0] },
  } as RecordItem;
  assert.equal(isOfferEligible(candidate, [evaluation]), false);
  const suitable = {
    ...candidate,
    data: {
      ...candidate.data,
      interviewDecision: {
        result: interviewDecisions[0],
        position: "Engineer",
        positionId: "position-1",
        fingerprint: evaluationFingerprint(summarizeEvaluations([evaluation]), candidate),
      },
    },
  };
  assert.equal(isOfferEligible(suitable, [evaluation]), true);
  assert.equal(isOfferEligible(suitable, []), false);
  assert.equal(isOfferEligible(suitable, [{ ...evaluation, status: "Bản nháp" }]), false);
  assert.equal(isOfferEligible(suitable, [{ ...evaluation, version: 2 }]), false);
  assert.equal(
    isOfferEligible({ ...suitable, data: { ...suitable.data, position: "Manager" } }, [
      evaluation,
    ]),
    false,
  );
  for (const result of interviewDecisions.slice(1)) {
    assert.equal(
      isOfferEligible(
        {
          ...suitable,
          data: {
            ...suitable.data,
            interviewDecision: { ...suitable.data.interviewDecision, result },
          },
        },
        [evaluation],
      ),
      false,
    );
  }
  for (const status of [
    "Không phù hợp - Vòng CV",
    "Không phù hợp - Vòng PV",
    "Kết thúc tuyển dụng",
    "Chấm dứt hợp đồng",
    "Nhân viên chính thức",
  ]) {
    assert.equal(isOfferEligible({ ...suitable, status }, [evaluation]), false);
  }
});
