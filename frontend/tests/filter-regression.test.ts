import test from "node:test";
import assert from "node:assert/strict";
import type { RecordItem } from "../src/shared/domain";
import type { CandidateFilterState } from "../src/features/candidates/types";
import { filterAndSortCandidates, calculateCandidateStats, candidateStatusGroups } from "../src/features/candidates/lib/candidate-helpers";
import { matchesRecordStatus, upcomingInterviewFilter } from "../src/features/records/lib/display-status";
import { recordDepartments } from "../src/features/records/lib/record-departments";

const record = (data: any = {}, status = "Chờ sàng lọc", module = "candidates") => ({
  id: String(data.name || status), code: "UV-TEST", module, status, data,
} as RecordItem);
const all: CandidateFilterState = { search: "", status: "all", position: "all", department: "all", source: "all", fitScore: "all", aiStatus: "all", onlyDuplicates: false, selectedSkills: [], minSkillMatch: 0 };
const filter = (records: RecordItem[], changes: Partial<CandidateFilterState>) => filterAndSortCandidates(records, { ...all, ...changes }, "name", "asc");

test("candidate search combines Vietnamese accent-insensitive words across fields without searching private notes", () => {
  const records = [record({ name: "Đỗ Ngọc Linh", position: "Business Analyst", school: "Đại học Quốc gia", skills: "Phân tích nghiệp vụ", notes: "Riêng tư" })];
  for (const search of ["  DO   NGOC LINH  ", "linh analyst", "dai hoc", "phan tich"])
    assert.equal(filter(records, { search }).length, 1);
  assert.equal(filter(records, { search: "rieng tu" }).length, 0);
});

test("missing and invalid fit scores are unscored, while a genuine zero remains a low score", () => {
  const records = [undefined, null, "", "  ", "bad", NaN, Infinity, -1, 101, 0, 59, 60, 79, 80, 100].map((fit, index) => record({ name: String(index), fit }));
  assert.equal(filter(records, { fitScore: "none" }).length, 9);
  assert.equal(filter(records, { fitScore: "low" }).length, 2);
  assert.equal(filter(records, { fitScore: "medium" }).length, 2);
  assert.equal(filter(records, { fitScore: "high" }).length, 2);
});

test("each candidate summary filter returns the same population counted in that summary", () => {
  const records = candidateStatusGroups.flatMap(group => group.statuses.map(status => record({}, status)));
  const stats = calculateCandidateStats(records);
  for (const [index, count] of [stats.pendingScreening, stats.interviewing, stats.offeredOrHired].entries())
    assert.equal(filter(records, { status: candidateStatusGroups[index].value }).length, count);
  assert.ok(filter(records, { status: "group:onboarding" }).some(row => row.status === "Nhân viên chính thức"));
});

test("the Other source filter includes legacy empty sources displayed as Other in the table", () => {
  const records = [undefined, null, "", "Khác", "Website VCS"].map((source, index) => record({ name: String(index), source }));
  assert.equal(filter(records, { source: "Khác" }).length, 4);
  assert.equal(filter(records, { source: "Website VCS" }).length, 1);
});

test("completed evaluations remain selectable after HR adds a conclusion", () => {
  const evaluation = record({ hrReviewStatus: "Phù hợp" }, "Đã hoàn thành", "evaluations");
  assert.equal(matchesRecordStatus(evaluation, "Đã hoàn thành"), true);
  assert.equal(matchesRecordStatus(evaluation, "Phù hợp"), true);
  assert.equal(matchesRecordStatus(evaluation, "Bản nháp"), false);
});

test("interview summary includes both invitation states, and confirmation excludes cancelled interviews", () => {
  for (const status of ["Đã gửi thư mời", "Chưa gửi thư mời"])
    assert.equal(matchesRecordStatus(record({}, status, "interviews"), upcomingInterviewFilter), true);
  assert.equal(matchesRecordStatus(record({}, "Đã hoàn thành", "interviews"), upcomingInterviewFilter), false);
  assert.equal(matchesRecordStatus(record({ candidateResponse: { answer: "accepted" } }, "Đã gửi thư mời", "interviews"), "Xác nhận tham gia"), true);
  assert.equal(matchesRecordStatus(record({ candidateResponse: { answer: "accepted" } }, "Đã hủy", "interviews"), "Xác nhận tham gia"), false);
});

test("test department filters follow all linked positions using only supplied authorized references", () => {
  const testRecord = record({ positionIds: ["position-a", "position-b"] }, "Đang sử dụng", "tests");
  const positions = [
    { ...record({ department: "Phòng Công nghệ" }, "Đang sử dụng", "positions"), id: "position-a" },
    { ...record({ department: "Phòng Tài chính" }, "Đang sử dụng", "positions"), id: "position-b" },
    { ...record({ department: "Không được liên kết" }, "Đang sử dụng", "positions"), id: "position-c" },
  ];
  assert.deepEqual(recordDepartments(testRecord, positions), ["Phòng Công nghệ", "Phòng Tài chính"]);
  assert.deepEqual(recordDepartments(testRecord, []), []);
  assert.deepEqual(recordDepartments(record({ department: "IT" }), []), ["IT"]);
});
