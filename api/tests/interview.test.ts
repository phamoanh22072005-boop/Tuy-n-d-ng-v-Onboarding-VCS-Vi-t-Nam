import { test } from "node:test";
import assert from "node:assert/strict";
import {
  summarizeEvaluations,
  replyDeadline,
  interviewTimestamp,
  type RecordItem,
} from "../shared/domain";
const r = (id: string, status: string, score: number): RecordItem => ({
  id,
  code: id,
  module: "evaluations",
  createdBy: 1,
  createdAt: "",
  updatedAt: "",
  version: 1,
  status,
  data: {
    interviewer: "HR",
    round: "Vòng 1",
    result: "Phù hợp",
    ...Object.fromEntries(Array.from({ length: 15 }, (_, i) => [`score${i}`, score])),
  },
});
test("interview summary excludes drafts and averages completed scorecards", () => {
  const summary = summarizeEvaluations([
    r("b", "Đã hoàn thành", 4),
    r("a", "Đã hoàn thành", 5),
    r("draft", "Bản nháp", 1),
  ]);
  assert.equal(summary.count, 2);
  assert.equal(summary.average, 67.5);
  assert.deepEqual(
    summary.items.map((i) => i.id),
    ["a", "b"],
  );
  assert.equal(summarizeEvaluations([]).average, null);
});
test("invitation deadlines use Vietnam time and never exceed the interview time", () => {
  assert.equal(
    interviewTimestamp("2026-10-10T10:00"),
    Date.parse("2026-10-10T03:00:00Z"),
  );
  assert.equal(
    interviewTimestamp("2026-10-10T10:00:00"),
    Date.parse("2026-10-10T03:00:00Z"),
  );
  assert.equal(
    replyDeadline({
      scheduledAt: "2026-10-10T10:00",
      responseDeadline: "2026-10-11T10:00",
    }),
    interviewTimestamp("2026-10-10T10:00"),
  );
  assert.equal(
    replyDeadline({
      scheduledAt: "2026-10-10T10:00",
      responseDeadline: "2026-10-09T10:00",
    }),
    interviewTimestamp("2026-10-09T10:00"),
  );
});
