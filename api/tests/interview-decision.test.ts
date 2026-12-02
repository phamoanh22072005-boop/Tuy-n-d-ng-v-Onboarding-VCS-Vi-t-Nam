import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import type { Request, Response } from "express";
import type { PoolConnection } from "mysql2/promise";
import { pool, toRecord } from "../database/mysql.js";
import { interviewDecisions, summarizeEvaluations, type RecordItem } from "../shared/domain.js";
import { interviewDecisionPositionCurrent as frontendPositionCurrent } from "../../frontend/src/shared/policies/interview.js";
import { assertOfferEligible, evaluationFingerprint, interviewDecisionCurrent } from "../modules/interviews/evaluation.service.js";
import { listRecords } from "../modules/records/records.controller.js";

test("conclusion binds the locked candidate position; summary and offer checks reject stale and legacy decisions", async (t) => {
  process.env.JWT_SECRET ||= "interview-decision-test-secret-at-least-32-characters";
  const { concludeInterview, getSummary } = await import("../modules/interviews/interview.workflow.js");
  let candidate = {
    id: "candidate", code: "UV-1", module: "candidates", version: 4,
    status: "Đạt yêu cầu phỏng vấn", created_by: 1,
    data: { position: "Engineer", positionId: "position-1", name: "Candidate" } as Record<string, any>,
  };
  let evaluation = {
    id: "evaluation", code: "DG-1", module: "evaluations", version: 1,
    status: "Đã hoàn thành", data: { candidateId: "candidate", result: interviewDecisions[0] },
  };
  const execute = async (sql: string, values: any[] = []) => {
    if (sql.startsWith("SELECT * FROM records WHERE module=?")) return [[evaluation]];
    if (sql === "SELECT * FROM records WHERE module='candidates'") return [[candidate]];
    if (sql.startsWith("SELECT * FROM candidates WHERE id=?") || sql === "SELECT * FROM records WHERE id=?") return [[candidate]];
    if (sql.startsWith("SELECT * FROM records WHERE module='evaluations'")) return [[evaluation]];
    if (sql.startsWith("SELECT id FROM records WHERE module='offers'")) return [[]];
    if (sql.startsWith("UPDATE candidates SET data=")) {
      candidate = { ...candidate, data: JSON.parse(values[0]), status: values[1], version: candidate.version + 1 };
      return [{ affectedRows: 1 }];
    }
    if (sql.startsWith("UPDATE candidates SET status=")) {
      candidate.status = values[0];
      return [{ affectedRows: 1 }];
    }
    if (sql.startsWith("INSERT INTO audit_logs")) return [{}];
    assert.fail(`Unexpected SQL: ${sql}`);
  };
  const connection = {
    execute, beginTransaction: async () => {}, commit: async () => {},
    rollback: async () => {}, release: () => {},
  } as unknown as PoolConnection;
  t.mock.method(pool, "execute", execute);
  t.mock.method(pool, "getConnection", async () => connection);
  const request = (role = "ADMIN") => ({
    params: { id: "candidate" }, user: { id: 1, role, name: "HR" },
    permissions: { candidates: { view: true, edit: true }, evaluations: { view: true } },
    body: { version: candidate.version, result: interviewDecisions[0], notes: "Suitable for this position" },
  }) as unknown as Request;
  let response: any;
  const res = { json: (value: any) => { response = value; } } as Response;
  const record = () => toRecord(candidate) as RecordItem;
  const summary = () => summarizeEvaluations([toRecord(evaluation) as RecordItem]);
  const list = async () => {
    const req: any = request();
    req.params = { module: "evaluations" };
    req.query = {};
    await listRecords(req, res);
    return response[0].data;
  };
  const assertCurrent = async (expected: boolean) => {
    assert.equal(interviewDecisionCurrent(record(), summary()), expected);
    assert.equal(frontendPositionCurrent(candidate.data), expected);
    await getSummary(request(), res);
    assert.equal(response.decisionCurrent, expected);
    const listed = await list();
    assert.equal(listed.hrReviewDecision.current, expected);
    assert.equal(listed.hrReviewDecision.notes, candidate.data.interviewDecision.notes);
    assert.equal(listed.hrReviewStatus, expected ? "Phù hợp" : "");
    assert.equal(listed.hrReviewDecision.fingerprint, undefined);
    assert.equal(listed.hrReviewDecision.positionId, undefined);
    if (expected) await assertOfferEligible(record(), connection);
    else await assert.rejects(assertOfferEligible(record(), connection), /còn hiệu lực/);
  };

  await assert.rejects(concludeInterview(request("INTERVIEWER"), res), /Chỉ HR/);
  assert.equal((await list()).hrReviewDecision, null);
  await concludeInterview(request(), res);
  assert.deepEqual(response.decision, {
    result: interviewDecisions[0], notes: "Suitable for this position", by: "HR",
    at: candidate.data.interviewDecision.at, current: true,
  });
  assert.equal(candidate.data.interviewDecision.position, "Engineer");
  assert.equal(candidate.data.interviewDecision.positionId, "position-1");
  await assertCurrent(true);

  candidate.data.name = "Renamed candidate";
  await assertCurrent(true);
  candidate.data.position = "Manager";
  await assertCurrent(false);
  candidate.data.position = "Engineer";
  candidate.data.positionId = "position-2";
  await assertCurrent(false);
  candidate.data.positionId = "position-1";
  const currentDecision = { ...candidate.data.interviewDecision };

  // Even a matching modern hash cannot make a legacy decision without a snapshot valid.
  delete candidate.data.interviewDecision.position;
  delete candidate.data.interviewDecision.positionId;
  await assertCurrent(false);
  candidate.data.interviewDecision = {
    ...currentDecision,
    fingerprint: createHash("sha256").update(JSON.stringify(summary().items.map((item) => [item.id, item.version]))).digest("hex"),
  };
  assert.equal(interviewDecisionCurrent(record(), summary()), false);
  await assert.rejects(assertOfferEligible(record(), connection), /còn hiệu lực/);

  candidate.data.position = "Manager";
  await concludeInterview(request(), res);
  await assertCurrent(true);
  assert.equal(candidate.data.interviewDecision.fingerprint, evaluationFingerprint(summary(), record()));
  evaluation = { ...evaluation, version: 2 };
  assert.equal(interviewDecisionCurrent(record(), summary()), false);
  await getSummary(request(), res);
  assert.equal(response.decisionCurrent, false);
  await assert.rejects(assertOfferEligible(record(), connection), /còn hiệu lực/);

  // Candidate forms use a position label and need not have a catalog position ID.
  delete candidate.data.positionId;
  await concludeInterview(request(), res);
  assert.equal(candidate.data.interviewDecision.positionId, null);
  await assertCurrent(true);
  candidate.data.position = "Another position";
  await assertCurrent(false);
});
