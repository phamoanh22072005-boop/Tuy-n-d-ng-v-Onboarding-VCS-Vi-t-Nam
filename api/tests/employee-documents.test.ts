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

test("completion requires all mandatory uploaded files, never client checkboxes or approval flags", () => {
  assert.equal(
    employeeDocumentSummary({ doc5: true, doc6: true, progress: 100 }).progress,
    0,
  );
  assert.equal(deriveEmployeeDocuments({ doc5: true }).doc5, false);
  assert.equal(
    employeeDocumentSummary({ employeeDocuments: { 5: { status: "approved" } } })
      .progress,
    0,
  );
  const data = {
    employeeDocuments: {
      5: { fileId: "cv", status: "pending" },
      6: { fileId: "health", status: "revision" },
    },
  };
  assert.deepEqual(employeeDocumentSummary(data), {
    progress: 40,
    status: "Chưa đủ hồ sơ",
  });
  assert.equal(deriveEmployeeDocuments(data).submittedCount, 2);
  assert.equal(deriveEmployeeDocuments(data).doc5, true);
  assert.deepEqual(
    employeeDocumentSummary({ employeeDocuments: { 5: data.employeeDocuments[5] } }),
    { progress: 20, status: "Chưa đủ hồ sơ" },
  );
});

test("the complete checklist reuses existing slots without relabeling or dropping archived files", () => {
  assert.equal(documentChecklist.length, 6);
  assert.ok(documentChecklist.includes("Ảnh chân dung"));
  assert.ok(documentChecklist.includes("Hồ sơ BHXH (nếu có)"));
  const data = {
    documentChecklistVersion: 2,
    employeeDocuments: Object.fromEntries(
      Array.from({ length: 12 }, (_, index) => [
        index,
        {
          fileId: `file-${index}`,
          name: `file-${index}.pdf`,
          status: "approved",
          revision: 3,
          submittedAt: "before",
        },
      ]),
    ),
  };
  const upgraded = upgradeEmployeeDocumentChecklist(data);
  assert.deepEqual(upgraded.employeeDocuments, data.employeeDocuments);
  assert.deepEqual(
    employeeDocumentSlots(upgraded).map((slot) => [slot.index, slot.document?.fileId]),
    [
      [5, "file-5"],
      [6, "file-6"],
      [4, "file-4"],
      [7, "file-7"],
      [12, undefined],
      [8, "file-8"],
    ],
  );
  assert.equal(
    legacyEmployeeDocumentSlots(upgraded).find((slot) => slot.index === 1)?.label,
    "Hồ sơ lao động",
  );
  assert.equal(
    legacyEmployeeDocumentSlots(upgraded).find((slot) => slot.index === 11)?.label,
    "Hợp đồng lao động",
  );
  assert.equal(
    legacyEmployeeDocumentSlots(upgraded).some((slot) => [5, 6].includes(slot.index)),
    false,
  );
  assert.equal(upgraded.submittedCount, 5);
  assert.equal(upgraded.progress, 80);
  assert.equal(
    publicEmployeeDocuments(upgraded, "NV", "Đã đủ hồ sơ").documents.length,
    6,
  );
  assert.equal(
    employeeDocumentSummary({
      employeeDocuments: { 0: { fileId: "legacy" }, 4: { fileId: "cccd" } },
    }).progress,
    20,
  );
});

test("document portal whitelists metadata and keeps internal file IDs and tokens private", () => {
  const data = {
    name: "QA",
    position: "Dev",
    email: "private@example.com",
    candidateId: "candidate",
    documentRequestTokenHash: "private-token",
    documentRequestExpiresAt: "expiry",
    employeeDocuments: {
      5: {
        fileId: "private-file",
        name: "so-yeu.pdf",
        status: "approved",
        revision: 1,
        submittedAt: "now",
        reviewedBy: "HR",
        reviewedAt: "later",
        note: "Previous note",
      },
    },
  };
  const visible = publicEmployeeDocuments(data, "NV-TEST", "Chưa đủ hồ sơ");
  assert.equal(visible.documents.length, 6);
  assert.equal(visible.submittedCount, 1);
  assert.equal(visible.documents[0].document?.name, "so-yeu.pdf");
  for (const key of ["fileId", "reviewedBy", "reviewedAt"])
    assert.equal((visible.documents[0].document as any)[key], undefined);
  for (const key of ["candidateId", "email", "documentRequestTokenHash"])
    assert.equal((visible as any)[key], undefined);
  const record: RecordItem = {
    id: "id",
    code: "NV-TEST",
    module: "employeeFiles",
    status: "Đã đủ hồ sơ",
    version: 1,
    createdBy: 1,
    createdAt: "",
    updatedAt: "",
    data,
  };
  const projected = projectRecord(record);
  assert.equal(projected.data.documentRequestTokenHash, undefined);
  assert.equal(projected.data.employeeDocuments[5].fileId, "private-file");
  assert.equal(projected.data.progress, 20);
  assert.equal(projected.status, "Chưa đủ hồ sơ");
  assert.equal(data.documentRequestTokenHash, "private-token");
});
