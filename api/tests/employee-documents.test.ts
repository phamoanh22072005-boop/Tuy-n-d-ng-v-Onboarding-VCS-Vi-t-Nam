import { test } from "node:test";
import assert from "node:assert/strict";
import {
  employeeDocumentSummary,
  deriveEmployeeDocuments,
  publicEmployeeDocuments,
  projectRecord,
  documentChecklist,
  employeeDocumentSlots,
  legacyEmployeeDocumentSlots,
  upgradeEmployeeDocumentChecklist,
  type RecordItem,
} from "../shared/domain";
test("document progress counts verified attachments, not client checkboxes", () => {
  const data = { doc0: true, doc1: true, doc2: true, doc3: true };
  assert.equal(employeeDocumentSummary(data).progress, 0);
  assert.equal(deriveEmployeeDocuments(data).doc0, false);
  const documents = {
    employeeDocuments: {
      0: { status: "approved" },
      1: { status: "pending" },
      2: { status: "revision" },
    },
  };
  assert.deepEqual(employeeDocumentSummary(documents), {
    progress: 25,
    status: "Yêu cầu bổ sung",
  });
  assert.equal(deriveEmployeeDocuments(documents).doc0, true);
  assert.equal(deriveEmployeeDocuments(documents).doc1, false);
  assert.equal(
    employeeDocumentSummary({ employeeDocuments: { 0: { status: "pending" } } }).status,
    "Chờ kiểm tra hồ sơ",
  );
  assert.equal(employeeDocumentSummary({}).status, "Chưa đủ hồ sơ");
  assert.deepEqual(
    employeeDocumentSummary({
      employeeDocuments: Object.fromEntries(
        [0, 1, 2, 3].map((index) => [index, { status: "approved" }]),
      ),
    }),
    { progress: 100, status: "Đã đủ hồ sơ" },
  );
});
test("eight-category checklist upgrades explicitly without relabeling or losing legacy attachments", () => {
  assert.deepEqual(documentChecklist, [
    "Bản sao CCCD", "Sơ yếu lý lịch", "Giấy khám sức khỏe", "Bằng cấp/ chứng chỉ",
    "Bảo hiểm xã hội", "Hợp đồng thử việc", "Hợp đồng bảo mật thông tin", "Hợp đồng lao động",
  ]);
  const legacy = {
    documentWorkflowVersion: 1,
    employeeDocuments: Object.fromEntries([0, 1, 2, 3].map((index) => [index, {
      fileId: `legacy-${index}`, name: `legacy-${index}.pdf`, status: "approved", revision: 3,
      submittedAt: "before", reviewedBy: "HR", note: "Original review",
    }])),
  };
  assert.equal(employeeDocumentSummary(legacy).progress, 100);
  const upgraded = upgradeEmployeeDocumentChecklist(legacy);
  assert.equal(upgraded.documentChecklistVersion, 2);
  assert.deepEqual(upgraded.employeeDocuments, legacy.employeeDocuments);
  assert.equal(upgraded.progress, 0);
  assert.equal(upgraded.submittedCount, 0);
  assert.deepEqual(employeeDocumentSlots(upgraded).map((slot) => slot.index), [4,5,6,7,8,9,10,11]);
  assert.equal(legacyEmployeeDocumentSlots(upgraded)[1].label, "Hồ sơ lao động");
  assert.equal(legacyEmployeeDocumentSlots(upgraded)[1].document?.fileId, "legacy-1");
  assert.equal(employeeDocumentSlots(upgraded).every((slot) => slot.document === null), true);
  const current = { ...upgraded, employeeDocuments: { ...upgraded.employeeDocuments,
    ...Object.fromEntries([4,5,6,7,8,9,10,11].map((index) => [index, { status: "approved", fileId: `new-${index}` }])),
  }};
  assert.equal(employeeDocumentSummary(current).progress, 100);
  assert.equal(deriveEmployeeDocuments(current).submittedCount, 8);
  current.employeeDocuments[11].status = "revision";
  assert.equal(employeeDocumentSummary(current).progress, 88);
  assert.equal(deriveEmployeeDocuments(current).submittedCount, 8);
  const reissued = upgradeEmployeeDocumentChecklist(current);
  assert.deepEqual(reissued.employeeDocuments, current.employeeDocuments);
  const portal = publicEmployeeDocuments(current, "NV", "Yêu cầu bổ sung");
  assert.equal(portal.documents.length, 8);
  assert.equal(portal.submittedCount, 8);
  assert.equal(JSON.stringify(portal).includes("legacy-"), false);
  assert.equal(legacy.documentWorkflowVersion, 1);
  assert.equal((legacy as any).documentChecklistVersion, undefined);
});
test("document portal has an explicit whitelist and never exposes tokens or internal file IDs", () => {
  const data = {
    name: "QA",
    position: "Dev",
    email: "private@example.com",
    candidateId: "candidate",
    documentRequestTokenHash: "secret",
    documentRequestExpiresAt: "expiry",
    employeeDocuments: {
      0: {
        fileId: "private-file",
        name: "cccd.pdf",
        status: "revision",
        revision: 1,
        submittedAt: "now",
        reviewedBy: "HR",
        reviewedAt: "later",
        note: "Bổ sung trang sau",
      },
    },
  };
  const visible = publicEmployeeDocuments(data, "NV-TEST", "Yêu cầu bổ sung");
  assert.equal(visible.documents.length, 4);
  assert.equal(visible.documents[0].document?.note, "Bổ sung trang sau");
  for (const key of ["fileId", "reviewedBy", "reviewedAt"])
    assert.equal((visible.documents[0].document as any)[key], undefined);
  for (const key of ["candidateId", "email", "documentRequestTokenHash"])
    assert.equal((visible as any)[key], undefined);
  const record: RecordItem = {
    id: "id",
    code: "NV-TEST",
    module: "employeeFiles",
    status: "Chưa đủ hồ sơ",
    version: 1,
    createdBy: 1,
    createdAt: "",
    updatedAt: "",
    data,
  };
  assert.equal(projectRecord(record).data.documentRequestTokenHash, undefined);
  assert.equal(projectRecord(record).data.employeeDocuments[0].fileId, "private-file");
  assert.equal(data.documentRequestTokenHash, "secret");
});
