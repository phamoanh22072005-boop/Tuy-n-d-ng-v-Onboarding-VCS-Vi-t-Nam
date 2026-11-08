import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { pool } from "../database/mysql.js";
import { validateRefs } from "../modules/records/record.service.js";
import { projectRecord, dataSchema } from "../shared/domain.js";

test("plan print metadata uses the canonical proposal code and responsible person's name", async () => {
  const proposal = {
    id: "proposal",
    code: "DX-REAL",
    module: "proposals",
    status: "Được chấp nhận",
    data: {
      name: "Approved proposal",
      position: "Engineer",
      department: "IT",
      quantity: 2,
    },
  };
  const execute = mock.method(pool, "execute", (async (sql: string) => {
    if (sql.includes("FROM records")) return [[proposal], []];
    if (sql.includes("FROM users"))
      return [
        [
          {
            id: 7,
            name: "Canonical HR",
            department: "Phòng Tổ chức hành chính",
            data: {},
          },
        ],
        [],
      ];
    throw new Error(sql);
  }) as any);
  try {
    const data = dataSchema("plans").parse({
      name: "Plan",
      proposalId: "proposal",
      owner: "7",
      salaryMin: 0,
      salaryMax: 1,
      startDate: "2026-10-01",
      endDate: "2026-10-31",
      method: "Nội bộ",
      proposalCode: "FORGED",
    });
    assert.equal((data as any).proposalCode, undefined);
    const validated = await validateRefs(
      { user: { id: 1, role: "ADMIN" }, permissions: {} } as any,
      "plans",
      data,
    );
    assert.equal(validated.proposalCode, "DX-REAL");
    assert.equal(validated.ownerName, "Canonical HR");
    assert.equal(
      projectRecord({ module: "plans", data: validated } as any).data.proposalCode,
      "DX-REAL",
    );
    assert.equal(validated.name, "Plan");
    assert.equal(validated.proposalName, "Approved proposal");
  } finally {
    execute.mock.restore();
  }
});
