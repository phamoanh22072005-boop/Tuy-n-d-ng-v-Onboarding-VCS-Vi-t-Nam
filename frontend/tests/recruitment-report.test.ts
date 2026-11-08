import { test } from "node:test";
import assert from "node:assert/strict";
import {
  candidatePlanId,
  recruitmentReport,
  addCounts,
  reportDate,
} from "../src/features/reports/lib/recruitment-report";
import {
  planPrintDocument,
  offerPrintDocument,
  recruitmentPrintDocument,
} from "../src/features/reports/lib/print-document";
import type { RecordItem } from "../src/shared/domain";

const row = (
  id: string,
  module: string,
  data: Record<string, any> = {},
  status = "Đang hội nhập",
  createdAt = "2026-10-01",
) =>
  ({
    id,
    code: id,
    module,
    data,
    status,
    createdAt,
    updatedAt: createdAt,
    createdBy: 1,
    version: 1,
  }) as RecordItem;
const plan1 = row("KH-1", "plans", {
  name: "Kế hoạch 1",
  position: "Engineer",
  positionId: "p",
  department: "IT",
  quantity: 2,
});
const plan2 = row("KH-2", "plans", {
  name: "Kế hoạch 2",
  position: "Engineer",
  positionId: "p",
  department: "IT",
  quantity: 3,
});
const records = [
  plan1,
  plan2,
  row("job-1", "jobs", { planId: "KH-1" }),
  row("job-2", "jobs", { planId: "KH-2" }),
  row(
    "c1",
    "candidates",
    { planId: "KH-1", source: "LinkedIn" },
    "Đang hội nhập",
    "2026-09-30T18:30:00Z",
  ),
  row("c2", "candidates", { jobId: "job-2", source: "TopCV" }),
  row(
    "c3",
    "candidates",
    { planId: "KH-1", jobId: "job-2", source: "Website VCS" },
    "Chờ sàng lọc",
    "2026-10-08",
  ),
  row("orphan", "candidates", { position: "Engineer", source: "LinkedIn" }),
  row("outside", "candidates", { planId: "KH-1" }, "Đang hội nhập", "2026-11-01"),
  row("i1", "interviews", { candidateId: "c1", round: "Vòng 1" }, "Đã hoàn thành"),
  row("i2", "interviews", { candidateId: "c2", round: "Vòng 2" }, "Đã hoàn thành"),
  row("cancelled", "interviews", { candidateId: "c1", round: "Vòng 2" }, "Đã hủy"),
  row(
    "e1",
    "evaluations",
    { candidateId: "c1", interviewId: "i1", result: "Phù hợp – Đề xuất tuyển dụng" },
    "Đã hoàn thành",
  ),
  row(
    "e2",
    "evaluations",
    {
      candidateId: "c1",
      interviewId: "i1",
      result: "Chưa phù hợp – Không đề xuất tuyển dụng",
    },
    "Đã hoàn thành",
  ),
  row(
    "e3",
    "evaluations",
    { candidateId: "c2", interviewId: "i2", result: "Phù hợp – Đề xuất tuyển dụng" },
    "Đã hoàn thành",
  ),
  row(
    "draft",
    "evaluations",
    {
      candidateId: "c2",
      interviewId: "i2",
      result: "Chưa phù hợp – Không đề xuất tuyển dụng",
    },
    "Bản nháp",
  ),
  row("o1", "offers", { candidateId: "c1", offerSentAt: "2026-10-05" }),
  row("o2", "offers", { candidateId: "c1", offerSentAt: "2026-10-06" }),
  row("o3", "offers", { candidateId: "c2" }, "Được chấp nhận"),
  row("n1", "onboarding", {
    candidateId: "c1",
    startDate: "2026-10-05",
    probationDecision: { outcome: "official", effectiveDate: "2026-10-20" },
  }),
  row("n2", "onboarding", {
    candidateId: "c2",
    startDate: "2026-11-01",
    probationDecision: { outcome: "official", effectiveDate: "2026-12-01" },
  }),
];

test("reports attribute exact plan references, aggregate one position across plans and count candidates once", () => {
  const result = recruitmentReport(
    [plan1, plan2],
    [...records, records.find((r) => r.id === "c1")!],
    "2026-10-01",
    "2026-10-31",
    "2026-10-25",
  );
  assert.deepEqual(result[0].counts, [2, 1, 1, 0, 0, 0, 1, 1, 1]);
  assert.deepEqual(result[1].counts, [1, 1, 0, 0, 1, 1, 0, 0, 0]);
  assert.equal(addCounts(result.map((r) => r.counts))[0], 3);
  assert.equal(
    candidatePlanId(
      records.find((r) => r.id === "c3")!,
      records,
    ),
    "KH-1",
  );
  assert.equal(
    candidatePlanId(
      records.find((r) => r.id === "orphan")!,
      records,
    ),
    undefined,
  );
  assert.equal(result[0].sources.find((r) => r.source === "Website")?.counts[0], 1);
  assert.equal(result[0].weeks.length, 5);
  assert.equal(result[0].weeks[0].counts[0], 1);
  assert.equal(result[0].weeks[1].counts[0], 1);
  assert.deepEqual(addCounts(result[0].weeks.map((r) => r.counts)), result[0].counts);
  assert.equal(reportDate("2026-09-30T18:30:00Z"), "2026-10-01");
  assert.equal(reportDate("2026-10-01 00:00:00"), "2026-10-01");
  assert.deepEqual(recruitmentReport([plan1], records, "2026-11-01", "2026-10-01"), []);
});

test("legacy JD chain is linked exactly and a newer failed interview does not reuse an older passing round", () => {
  const input = [
    plan1,
    row("jd", "jobDescriptions", { planId: plan1.id }),
    row("job", "jobs", { jobDescriptionId: "jd" }),
    row("c", "candidates", { jobId: "job" }),
    row(
      "i-old",
      "interviews",
      { candidateId: "c", round: "Vòng 1", scheduledAt: "2026-10-01" },
      "Đã hoàn thành",
    ),
    row(
      "i-new",
      "interviews",
      { candidateId: "c", round: "Vòng 1", scheduledAt: "2026-10-02" },
      "Đã hoàn thành",
    ),
    row(
      "eval",
      "evaluations",
      { candidateId: "c", interviewId: "i-old", result: "Phù hợp – Đề xuất tuyển dụng" },
      "Đã hoàn thành",
    ),
  ];
  assert.equal(candidatePlanId(input[3], input), plan1.id);
  const result = recruitmentReport([plan1], input, "2026-10-01", "2026-10-31")[0];
  assert.equal(result.counts[2], 1);
  assert.equal(result.counts[3], 0);
});

test("print templates use A4 orientation, canonical values, full source columns and escaped untrusted text", () => {
  const dangerous = '<script>alert("x")</script>';
  const plan = planPrintDocument(
    row("KH", "plans", {
      name: dangerous,
      proposalId: "proposal",
      proposalCode: "DX-01",
      owner: "7",
      ownerName: "HR Name",
      quantity: 2,
      salaryMin: 0,
      salaryMax: 10000000,
      description: "Line 1\nLine 2",
    }),
    [],
  );
  assert.ok(plan.html.includes("BM-TDNS-02"));
  assert.ok(plan.html.includes("DX-01"));
  assert.ok(plan.html.includes("HR Name"));
  assert.ok(plan.html.includes("&lt;script&gt;"));
  assert.ok(!plan.html.includes("<script>"));
  assert.ok(plan.html.includes("size: A4 portrait"));
  const offer = offerPrintDocument(
    row(
      "OF",
      "offers",
      {
        name: dangerous,
        salary: 10000000,
        probationSalary: 8500000,
        contract: "Hợp đồng dự án",
        managerName: "Manager",
        mealAllowance: 0,
      },
      "Bản nháp",
    ),
  );
  assert.ok(offer.html.includes("BM-TDNS-03"));
  assert.ok(offer.html.includes("BẢN DỰ THẢO"));
  assert.ok(offer.html.includes("85%"));
  assert.ok(offer.html.includes("☑ Hợp đồng dự án"));
  assert.ok(!offer.html.includes("<script>"));
  const result = recruitmentReport(
    [plan1, plan2],
    records,
    "2026-10-01",
    "2026-10-31",
    "2026-10-25",
  );
  for (const mode of ["plan", "position"] as const) {
    const report = recruitmentPrintDocument(
      result,
      "2026-10-01",
      "2026-10-31",
      mode,
      dangerous,
    );
    assert.equal(report.orientation, "landscape");
    assert.ok(report.html.includes("size: A4 landscape"));
    assert.ok(report.html.includes(mode === "plan" ? "BC-TDNS-01" : "BC-TDNS-02"));
    assert.ok(!report.html.includes("<script>"));
    assert.ok(report.html.includes("Số lượng làm chính thức"));
    assert.ok(report.html.includes("KH-1"));
    assert.ok(report.html.includes("KH-2"));
  }
});
