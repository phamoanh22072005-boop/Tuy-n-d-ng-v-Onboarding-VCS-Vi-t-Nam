import { test } from "node:test";
import assert from "node:assert/strict";
import { pool } from "../database/mysql.js";
import type { AuthRequest } from "../middleware/auth.js";

test("interview candidate eligibility applies to new associations, while existing schedules remain editable", async (t) => {
  process.env.JWT_SECRET ||= "interview-reference-test-secret-at-least-32-characters";
  const { validateRefs } = await import("../modules/records/record.service.js");
  const candidate = {
    id: "candidate",
    code: "UV-TEST",
    module: "candidates",
    status: "Lên lịch phỏng vấn",
    data: { name: "Candidate", department: "Engineering" },
  };
  t.mock.method(pool, "execute", async (sql: string, values: unknown[]) => {
    if (sql === "SELECT * FROM records WHERE id=?") {
      assert.equal(values[0], candidate.id);
      return [[candidate]];
    }
    if (sql.startsWith("SELECT id,name,email,role,department,data FROM users"))
      return [
        [
          {
            id: "manager",
            name: "Manager",
            email: "manager@example.com",
            role: "DEPT_MANAGER",
            data: {},
          },
        ],
      ];
    assert.fail(`Unexpected SQL: ${sql}`);
  });
  const req = {
    user: { id: 1, role: "ADMIN" },
    permissions: {},
    assignedCandidateIds: new Set(),
  } as unknown as AuthRequest;
  const data = () => ({ candidateId: candidate.id, interviewer: "manager" });

  await validateRefs(req, "interviews", data());

  for (const status of ["Đã lên lịch phỏng vấn", "Phù hợp", "Không phù hợp - Vòng PV"]) {
    candidate.status = status;
    const updated = await validateRefs(req, "interviews", data(), data());
    assert.equal(updated.candidateId, candidate.id);
    await assert.rejects(
      validateRefs(req, "interviews", data()),
      /Ứng viên phải ở trạng thái Lên lịch phỏng vấn/,
    );
    await assert.rejects(
      validateRefs(req, "interviews", data(), { candidateId: "other-candidate" }),
      /Ứng viên phải ở trạng thái Lên lịch phỏng vấn/,
    );
  }
});
