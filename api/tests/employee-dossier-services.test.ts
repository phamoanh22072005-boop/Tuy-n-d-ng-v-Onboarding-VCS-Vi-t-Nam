import { test } from "node:test";
import assert from "node:assert/strict";
import type { PoolConnection } from "mysql2/promise";
import { lockEmployeeFile, saveEmployeeFile } from "../modules/employee-documents/employee-documents.service.js";
import { assertVerifiedEmployeeFile } from "../modules/handover/handover.service.js";
import { employeeDocumentSlots, upgradeEmployeeDocumentChecklist, moduleMap, dataSchema } from "../shared/domain.js";
import { employeeDocumentSlots as frontendSlots, upgradeEmployeeDocumentChecklist as frontendUpgrade, moduleMap as frontendModules } from "../../frontend/src/shared/domain.js";

test("active shared policies agree on versioned indexes and retained legacy metadata", () => {
  assert.deepEqual(moduleMap.employeeFiles, frontendModules.employeeFiles);
  const parsed = dataSchema("employeeFiles").parse({ candidateId: "candidate", documentChecklistVersion: 99, employeeDocuments: { 4: { status: "approved" } } });
  assert.equal(parsed.documentChecklistVersion, undefined);
  assert.equal(parsed.employeeDocuments, undefined);
  const data = { employeeDocuments: { 1: { fileId: "original", status: "approved", revision: 2 } } };
  assert.deepEqual(frontendUpgrade(data), upgradeEmployeeDocumentChecklist(data));
  assert.deepEqual(frontendSlots(data), employeeDocumentSlots(data));
  assert.deepEqual(frontendSlots(frontendUpgrade(data)), employeeDocumentSlots(upgradeEmployeeDocumentChecklist(data)));
});

test("locked dossier requires the exact accepted offer and preserves canonical candidate code", async () => {
  let offers: any[] = [];
  const initial: any = { id: "dossier", data: { candidateId: "candidate", acceptedOfferId: "offer" } };
  const conn = { execute: async (sql: string) => {
    if (sql.includes("module='candidates'")) return [[{ id: "candidate", code: "UV-123" }]];
    if (sql.includes("module='employeeFiles'")) return [[{ id: "dossier", data: initial.data }]];
    if (sql.includes("module='offers'")) return [offers];
    throw new Error(sql);
  }} as unknown as PoolConnection;
  await assert.rejects(lockEmployeeFile(conn, initial), /đồng ý thư mời/);
  offers = [{ id: "other", module: "offers", status: "Được chấp nhận", data: { offerSentAt: "now", offerResponse: { answer: "accepted" } } }];
  await assert.rejects(lockEmployeeFile(conn, initial), /đồng ý thư mời/);
  offers[0].id = "offer";
  const record = await lockEmployeeFile(conn, initial);
  assert.equal(record.data.candidateCode, "UV-123");
  assert.equal(record.data.acceptedOfferId, "offer");
});

test("handover rejects legacy complete dossiers and requires eight current approvals for the same offer", async () => {
  let data: any = { acceptedOfferId: "offer", documentWorkflowVersion: 1,
    employeeDocuments: Object.fromEntries([0,1,2,3].map((index) => [index, { status: "approved" }])) };
  const conn = { execute: async () => [[{ id: "dossier", data }]] } as unknown as PoolConnection;
  const onboarding: any = { data: { candidateId: "candidate", acceptedOfferId: "offer" } };
  await assert.rejects(assertVerifiedEmployeeFile(conn, onboarding), /8 nhóm/);
  data = upgradeEmployeeDocumentChecklist(data);
  for (const index of [4,5,6,7,8,9,10,11]) data.employeeDocuments[index] = { status: "approved" };
  assert.equal((await assertVerifiedEmployeeFile(conn, onboarding)).id, "dossier");
  data.employeeDocuments[11].status = "pending";
  await assert.rejects(assertVerifiedEmployeeFile(conn, onboarding), /8 nhóm/);
  data.employeeDocuments[11].status = "approved";
  data.acceptedOfferId = "other";
  await assert.rejects(assertVerifiedEmployeeFile(conn, onboarding), /8 nhóm/);
});

test("saving a dossier derives count and approval progress rather than client totals", async () => {
  let params: any[] = [];
  const conn = { execute: async (_sql: string, values: any[]) => { params = values; return [{}]; } } as unknown as PoolConnection;
  await saveEmployeeFile(conn, { id: "dossier" } as any, {
    documentWorkflowVersion: 1, documentChecklistVersion: 2, progress: 100, submittedCount: 8,
    employeeDocuments: { 0: { status: "approved" }, 4: { status: "pending" }, 5: { status: "revision" } },
  });
  const saved = JSON.parse(params[0]);
  assert.equal(saved.progress, 0);
  assert.equal(saved.submittedCount, 2);
  assert.equal(params[1], "Yêu cầu bổ sung");
});
