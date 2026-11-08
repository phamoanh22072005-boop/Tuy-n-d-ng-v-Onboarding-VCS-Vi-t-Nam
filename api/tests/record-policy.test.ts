import { test } from "node:test";
import assert from "node:assert/strict";
import {
  dataSchema,
  inheritReference,
  projectRecord,
  markDuplicates,
  validateRecordStatus,
  moduleMap,
  type RecordItem,
} from "../shared/domain.js";
const candidate = {
  name: "Nguyễn Minh Anh",
  position: "Frontend Developer",
  department: "Phòng Công nghệ",
  email: "a@example.com",
  phone: "0901234567",
  birthDate: "1998-01-01",
  address: "Hà Nội",
  cvFile: "private-file",
  notes: "Thông tin nội bộ",
  approvedBy: "Sai",
};
const record = (
  id: string,
  data: Record<string, unknown>,
  module = "candidates",
): RecordItem => ({
  id,
  code: id,
  module,
  data,
  status: "Bản nháp",
  createdBy: null,
  createdAt: "2026-10-05",
  updatedAt: "2026-10-05",
  version: 1,
});
test("linked record inheritance uses canonical identity and excludes CV/PII", () => {
  const result = inheritReference(
    "evaluations",
    { candidateId: "c1", name: "Giả mạo", interviewer: "HR" },
    candidate,
  );
  assert.equal(result.name, candidate.name);
  assert.equal(result.cvFile, undefined);
  assert.equal(result.phone, undefined);
  assert.equal(result.approvedBy, undefined);
  assert.equal(result.interviewer, "HR");
  const legacy = projectRecord(
    record("e1", { ...candidate, candidateId: "c1", score0: 5 }, "evaluations"),
  );
  assert.equal(legacy.data.cvFile, undefined);
  assert.equal(legacy.data.birthDate, undefined);
  assert.equal(legacy.data.score0, 5);
  assert.equal(projectRecord(record("c1", candidate)).data.cvFile, "private-file");
});
test("plan inherits proposal snapshot without overwriting plan name", () => {
  const result = inheritReference(
    "plans",
    { name: "Kế hoạch mới", department: "Giả mạo", salary: 25000000 },
    {
      name: "Đề xuất gốc",
      department: "Phòng Công nghệ",
      position: "Frontend Developer",
      quantity: 2,
      approvedBy: "HR",
    },
  );
  assert.equal(result.name, "Kế hoạch mới");
  assert.equal(result.department, "Phòng Công nghệ");
  assert.equal(result.proposalName, "Đề xuất gốc");
  assert.equal(result.approvedBy, undefined);
});
test("duplicate detection normalizes Vietnamese text and telephone formatting", () => {
  const result = markDuplicates([
    record("a", candidate),
    record("b", {
      ...candidate,
      name: candidate.name.normalize("NFD"),
      phone: "+84 901.234.567",
      email: " A@example.com ",
    }),
  ]);
  assert.ok(result.every((r) => r.duplicate));
});
test("invalid calendar dates and fractional counts/scores are rejected", () => {
  const schema = dataSchema("candidates");
  const valid = { ...candidate, gender: "Nam", birthDate: "1998-01-01" };
  assert.ok(schema.safeParse(valid).success);
  assert.equal(schema.safeParse({ ...valid, birthDate: "2025-02-30" }).success, false);
  assert.equal(
    dataSchema("proposals").safeParse({
      name: "Đề xuất",
      department: "Phòng Công nghệ",
      position: "Developer",
      reason: "Kiểm thử",
      quantity: 1.5,
      neededDate: "2026-11-01",
      description: "Test",
      workingHours: "Giờ hành chính",
    }).success,
    false,
  );
});
test("passwords are validated without silently trimming user input", () => {
  const password = "  StrongPassword123  ";
  const result = dataSchema("users").parse({
    username: "qa",
    name: "QA",
    email: "qa@example.com",
    department: "Phòng Công nghệ",
    role: "HR",
    password,
    confirmPassword: password,
  });
  assert.equal(result.password, password);
});
test("status validation rejects arbitrary values and forged mail delivery", () => {
  assert.throws(() =>
    validateRecordStatus(
      moduleMap.candidates,
      "Sai trạng thái",
      "Chờ lên lịch phỏng vấn",
    ),
  );
  assert.throws(() =>
    validateRecordStatus(moduleMap.interviews, "Đã gửi thư mời", "Chưa gửi thư mời"),
  );
  assert.equal(
    validateRecordStatus(moduleMap.proposals, "Được chấp nhận", "Bản nháp"),
    "Bản nháp",
  );
});
