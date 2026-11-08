import { test } from "node:test";
import assert from "node:assert/strict";
import {
  probationReportSchema,
  probationEvaluationSchema,
  probationDecisionSchema,
  probationEvaluationCurrent,
  probationState,
  probationDueDate,
  vietnamToday,
  publicProbation,
} from "../shared/domain";
test("probation validation requires nonblank results, integer scores, reasons and valid dates", () => {
  assert.equal(probationReportSchema.safeParse({ results: " " }).success, false);
  assert.equal(
    probationReportSchema.safeParse({ results: "Đã hoàn thành công việc" }).success,
    true,
  );
  const evaluation = {
    score0: 4,
    score1: 4,
    score2: 4,
    score3: 4,
    strengths: "Tốt",
    improvements: "Cải thiện",
    recommendation: "pass",
  };
  assert.equal(probationEvaluationSchema.safeParse(evaluation).success, true);
  for (const score0 of [0, 6, 1.5, NaN])
    assert.equal(
      probationEvaluationSchema.safeParse({ ...evaluation, score0 }).success,
      false,
    );
  const decision = {
    outcome: "official",
    reason: "Căn cứ đánh giá",
    effectiveDate: "2026-02-28",
    confirmed: true,
  };
  assert.equal(probationDecisionSchema.safeParse(decision).success, true);
  assert.equal(
    probationDecisionSchema.safeParse({ ...decision, effectiveDate: "2026-02-30" })
      .success,
    false,
  );
  assert.equal(
    probationDecisionSchema.safeParse({ ...decision, confirmed: false }).success,
    false,
  );
});
test("new reports invalidate old evaluations and future decisions are not active employment", () => {
  assert.equal(
    probationEvaluationCurrent({
      probationEvaluation: { reportCount: 0 },
      probationReports: [],
    }),
    false,
  );
  const data = { probationReports: [{}], probationEvaluation: { reportCount: 1 } };
  assert.equal(probationEvaluationCurrent(data), true);
  assert.equal(
    probationEvaluationCurrent({ ...data, probationReports: [{}, {}] }),
    false,
  );
  assert.equal(probationState(data), "Chờ HR quyết định");
  assert.equal(
    probationState(
      { probationDecision: { outcome: "official", effectiveDate: "2026-10-06" } },
      Date.parse("2026-10-05T10:00:00Z"),
    ),
    "Chờ hiệu lực quyết định",
  );
  assert.equal(
    probationState(
      { probationDecision: { outcome: "official", effectiveDate: "2026-10-05" } },
      Date.parse("2026-10-05T10:00:00Z"),
    ),
    "Nhân viên chính thức",
  );
});
test("probation end is based on accepted offer dates using Vietnam calendar", () => {
  assert.equal(vietnamToday(Date.parse("2026-10-05T18:00:00Z")), "2026-10-06");
  assert.equal(
    probationDueDate({ probationMonths: 0, startDate: "2026-10-05" }),
    "2026-10-05",
  );
  assert.equal(
    probationDueDate({ probationMonths: 2, probationEnd: "2026-10-30" }),
    "2026-10-30",
  );
  assert.equal(probationDueDate({ probationMonths: 2, probationEnd: "2026-02-30" }), "");
});
test("public report portal excludes evaluation, HR reasons, salary, PII and tokens", () => {
  const data = {
    name: "QA",
    position: "Dev",
    salary: 20000000,
    email: "private",
    probationReportTokenHash: "secret",
    probationReports: [
      {
        id: "private-id",
        source: "hr-assisted",
        recordedBy: "HR",
        at: "now",
        results: "Work",
        difficulties: "",
        proposals: "",
      },
    ],
    probationEvaluation: { reportCount: 1, strengths: "private review" },
    probationDecision: {
      outcome: "official",
      effectiveDate: "2026-01-01",
      reason: "private HR reason",
      by: "HR",
    },
  };
  const visible = publicProbation(data, "HN-test");
  for (const key of [
    "salary",
    "email",
    "probationReportTokenHash",
    "probationEvaluation",
  ])
    assert.equal((visible as any)[key], undefined);
  assert.equal((visible.decision as any).reason, undefined);
  assert.equal((visible.reports[0] as any).recordedBy, undefined);
  assert.equal(visible.reports[0].results, "Work");
});
