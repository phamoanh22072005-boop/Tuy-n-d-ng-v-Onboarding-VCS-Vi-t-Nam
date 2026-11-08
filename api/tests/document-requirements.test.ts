import { test } from "node:test";
import assert from "node:assert/strict";
import { moduleMap, inheritReference, dataSchema, can } from "../shared/domain.js";
import { mailTemplate } from "../modules/mail/mail.service.js";
import type { RecordItem } from "../shared/domain.js";

test("approval lists expose approver and approval time", () => {
  for (const key of ["proposals", "plans"]) {
    assert.ok(moduleMap[key].columns.includes("approvedAt"));
    assert.ok(moduleMap[key].columns.includes("approvedBy"));
  }
});
test("JD and jobs select canonical positions, not free-text identity", () => {
  for (const key of ["jobDescriptions", "jobs"]) {
    assert.equal(
      moduleMap[key].fields.find((f) => f.key === "positionId")?.ref,
      "positions",
    );
    const d = inheritReference(
      key,
      { name: "Title", position: "Forged" },
      { name: "Engineer", department: "IT" },
    );
    assert.equal(d.position, "Engineer");
    assert.equal(d.name, "Title");
  }
});
test("evaluation has 15 score/notes pairs and canonical interview metadata", () => {
  assert.equal(
    moduleMap.evaluations.fields.filter((f) => /^score\d+$/.test(f.key)).length,
    15,
  );
  assert.equal(
    moduleMap.evaluations.fields.filter((f) => /^criterionNote\d+$/.test(f.key)).length,
    15,
  );
  for (const key of ["scheduledAt", "format", "candidateCode", "interviewerTitle"])
    assert.equal(moduleMap.evaluations.fields.find((f) => f.key === key)?.readOnly, true);
});
test("permission catalog is admin-only and custom roles have no implicit defaults", () => {
  assert.equal(can("HR", "permissions", "create"), false);
  assert.equal(can("ADMIN", "permissions", "create"), true);
  assert.equal(can("CUSTOM", "candidates", "view"), false);
  const data = {
    permissionCode: "CANDIDATE_VIEW",
    name: "Read candidates",
    moduleKey: "candidates",
    action: "view",
  };
  assert.equal(dataSchema("permissions").safeParse(data).success, true);
  assert.equal(
    dataSchema("permissions").safeParse({ ...data, action: "bogus" }).success,
    false,
  );
});
test("offer mail uses manager name, and post-interview rejection has a separate subject", () => {
  const record: RecordItem = {
    id: "offer",
    code: "OF-TEST",
    module: "offers",
    status: "approved",
    createdBy: 1,
    createdAt: "2026-10-10",
    updatedAt: "2026-10-10",
    version: 1,
    data: {
      name: "Candidate",
      position: "Engineer",
      manager: "1",
      managerName: "Manager Name",
      salary: 100,
      probationSalary: 85,
    },
  };
  assert.ok(mailTemplate(record, "offer").body.includes("Manager Name"));
  assert.notEqual(
    mailTemplate(record, "rejection").subject,
    mailTemplate(record, "rejection-after-interview").subject,
  );
});
