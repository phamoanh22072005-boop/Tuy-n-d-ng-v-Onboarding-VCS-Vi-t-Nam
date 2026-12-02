import { test } from "node:test";
import assert from "node:assert/strict";
import {
  probationCsv,
  probationExportRows,
} from "../src/features/probation/lib/export-probation";
import { probationNarrativeFields } from "../src/shared/domain";
import type { RecordItem } from "../src/shared/domain";
test("Excel-compatible CSV quotes multiline content and blocks formula injection", () => {
  const record: RecordItem = {
    id: "id",
    code: "HN-TEST",
    module: "onboarding",
    status: "open",
    createdBy: 1,
    version: 1,
    createdAt: "now",
    updatedAt: "now",
    data: {
      name: "=HYPERLINK(1)",
      probationReports: [{}],
      probationEvaluation: {
        reportCount: 1,
        kpis: [
          {
            task: "Task",
            target: "Target",
            result: 'Line 1\n"Line 2"',
            weight: 100,
            completion: 80,
            notes: " +CMD",
          },
        ],
      },
    },
  };
  const csv = probationCsv(record);
  assert.ok(csv.startsWith("\ufeff"));
  assert.ok(csv.includes("'=HYPERLINK(1)"));
  assert.ok(csv.includes('"Line 1\n""Line 2"""'));
  assert.ok(csv.includes("' +CMD"));
});

test("template export contains weighted criteria, complete narratives, HR disagreement and extension proposals", () => {
  const rows = probationExportRows({
    code: "HN-V2",
    data: {
      name: "Employee",
      probationReports: [{}],
      probationEvaluation: {
        formVersion: 2,
        reportCount: 1,
        ratings: [1, 2, 3, 4, 5].map((score, i) => ({
          score,
          completion: i === 4 ? "yes" : "good",
        })),
        ...Object.fromEntries(
          probationNarrativeFields.map(([key]) => [key, `Answer: ${key}`]),
        ),
        total: 3.3,
        overallRating: "Đạt",
        recommendation: "extend",
        employeeInfo: { birthDate: "2000-01-01", probationSalary: 10000000 },
      },
      probationHrAssessment: {
        formVersion: 2,
        workAgreement: "disagree",
        workReason: "Work reason",
        competencyAgreement: "disagree",
        competencyReason: "Skills reason",
        comments: "HR comments",
        recommendation: "extend",
      },
    },
  } as any);
  const serialized = JSON.stringify(rows);
  for (const expected of [
    "Gia hạn thời gian hội nhập",
    "Work reason",
    "Skills reason",
    "HR comments",
    "10000000",
    "2000-01-01",
    "Answer: salaryProposal",
    "Answer: trainingSupport",
  ])
    assert.ok(serialized.includes(expected), expected);
  assert.ok(rows.some((row) => row[0] === "Điểm trung bình /10" && row[1] === 3.3));
});
