import { test } from "node:test";
import assert from "node:assert/strict";
import { pool } from "../database/mysql.js";
import { validateRefs } from "../modules/records/record.service.js";

test("assigned department managers can evaluate candidates from another department without bypassing interview assignment", async (t) => {
  const candidate = {
    id: "candidate", code: "UV-TEST", module: "candidates", status: "Lên lịch phỏng vấn",
    data: { name: "Candidate", department: "Sales", position: "Sales specialist" },
  };
  const interview = {
    id: "interview", code: "PV-TEST", module: "interviews", status: "Đã hoàn thành",
    data: { candidateId: candidate.id, department: "Sales", interviewer: "7", interviewerEmail: "manager@example.com", round: "Vòng 1" },
  };
  t.mock.method(pool, "execute", async (sql: string, values: any[]) => {
    if (sql === "SELECT * FROM records WHERE id=?")
      return [[values[0] === candidate.id ? candidate : interview], []];
    if (sql.startsWith("SELECT name,data,role FROM users")) {
      assert.deepEqual(values, ["7", "manager@example.com", "7"]);
      return [[{ name: "Manager", role: "DEPT_MANAGER", data: { title: "Tr??ng ph?ng" } }], []];
    }
    assert.fail(`Unexpected SQL: ${sql}`);
  });
  const req: any = {
    user: { id: 7, role: "DEPT_MANAGER", name: "Manager", email: "manager@example.com", department: "IT" },
    permissions: { evaluations: { view: true, create: true, edit: true } },
    assignedCandidateIds: new Set([candidate.id]),
  };
  const data = () => ({ candidateId: candidate.id, interviewId: interview.id, interviewer: "Manager", department: "IT" });
  for (const existing of [undefined, data()]) {
    const result = await validateRefs(req, "evaluations", data(), existing);
    assert.equal(result.department, "Sales");
    assert.equal(result.interviewer, "Manager");
    assert.equal(result.candidateCode, "UV-TEST");
    assert.equal(result.interviewerTitle, "Tr??ng ph?ng");
  }
  interview.data.interviewer = "8";
  interview.data.interviewerEmail = "other@example.com";
  interview.data.department = "IT";
  await assert.rejects(validateRefs(req, "evaluations", data()), /Bạn không được phân công/);
  interview.data.interviewer = "7";
  interview.data.interviewerEmail = "manager@example.com";
  interview.status = "Chưa gửi thư mời";
  await assert.rejects(validateRefs(req, "evaluations", data()), /lịch phỏng vấn đã hoàn thành/);
  interview.status = "Đã hoàn thành";
  interview.data.candidateId = "another-candidate";
  await assert.rejects(validateRefs(req, "evaluations", data()), /gắn đúng ứng viên/);
  await assert.rejects(validateRefs(req, "documents", { department: "Sales" }), /Chỉ được tạo dữ liệu trong phòng ban/);
  await assert.rejects(validateRefs(req, "evaluations", { candidateId: candidate.id }), /Chỉ được tạo dữ liệu trong phòng ban/);
});
