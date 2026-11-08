import test from "node:test";
import assert from "node:assert/strict";
import { getCandidateAiFitAverage } from "../src/features/candidates/lib/candidate-helpers";
import type { RecordItem } from "../src/shared/domain";

const candidate = (items?: unknown[]) =>
  ({
    id: "candidate-fit-test",
    code: "UV-TEST",
    module: "candidates",
    status: "Chờ sàng lọc",
    version: 1,
    createdBy: 1,
    createdAt: "",
    updatedAt: "",
    data: { fit: 99, aiReview: { evidenceCoveragePercent: 100, items } },
  }) as RecordItem;

test("JD suitability averages criterion fit scores independently of evidence coverage, HR fit and confidence", () => {
  assert.equal(
    getCandidateAiFitAverage(
      candidate([
        { fitPercent: 20, choice: "documented", confidence: 0.99 },
        { fitPercent: 80, choice: "documented", confidence: 0.99 },
      ]),
    ),
    50,
  );
  assert.equal(
    getCandidateAiFitAverage(
      candidate([{ fitPercent: 80 }, { fitPercent: 81 }, { fitPercent: 90 }]),
    ),
    84,
  );
});

test("the denominator includes every criterion, including zero, missing and invalid scores", () => {
  assert.equal(
    getCandidateAiFitAverage(
      candidate([
        { fitPercent: 0 },
        { fitPercent: 100 },
        {},
        { fitPercent: null },
        { fitPercent: "90" },
        { fitPercent: NaN },
        { fitPercent: Infinity },
        { fitPercent: -1 },
        { fitPercent: 101 },
      ]),
    ),
    11,
  );
  assert.equal(getCandidateAiFitAverage(candidate([{ fitPercent: 0 }])), 0);
  assert.equal(
    getCandidateAiFitAverage(candidate([{ fitPercent: 90 }, {}, { fitPercent: 60 }])),
    50,
  );
});

test("unscored and legacy results have no average instead of a misleading zero or coverage value", () => {
  for (const items of [undefined, [], [{ choice: "documented", confidence: 0.99 }]])
    assert.equal(getCandidateAiFitAverage(candidate(items)), null);
  assert.equal(getCandidateAiFitAverage({ data: {} } as RecordItem), null);
});
