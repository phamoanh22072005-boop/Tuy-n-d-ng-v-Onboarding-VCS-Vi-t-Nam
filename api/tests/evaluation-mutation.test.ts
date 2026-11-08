import { test } from "node:test";
import assert from "node:assert/strict";
import type { AuthRequest } from "../middleware/auth.js";
import { pool } from "../database/mysql.js";
import {
  evaluationCandidateStatus,
  interviewDecisions,
} from "../shared/policies/interview.js";
import { moduleMap } from "../shared/modules/index.js";
import {
  evaluationCandidateStatus as frontendCandidateStatus,
  interviewDecisions as frontendDecisions,
} from "../../frontend/src/shared/policies/interview.js";
import { moduleMap as frontendModules } from "../../frontend/src/shared/modules/index.js";

const outcomes = [
  ["Phù hợp – Đề xuất tuyển dụng", "Phù hợp"],
  ["Cân nhắc – Đánh giá thêm", "Cân nhắc"],
  ["Chưa phù hợp – Không đề xuất tuyển dụng", "Không phù hợp - Vòng PV"],
] as const;

test("evaluation result options and status mappings agree across active shared policies", () => {
  const labels = outcomes.map(([result]) => result);
  assert.deepEqual(interviewDecisions, labels);
  assert.deepEqual(frontendDecisions, labels);
  for (const modules of [moduleMap, frontendModules])
    assert.deepEqual(
      modules.evaluations.fields.find((field) => field.key === "result")?.options,
      labels,
    );
  for (const mapper of [evaluationCandidateStatus, frontendCandidateStatus]) {
    for (const [result, expected] of outcomes) assert.equal(mapper(result), expected);
    for (const result of [undefined, "", "Ph? h?p", "C?n nh?c"])
      assert.equal(mapper(result), "Không phù hợp - Vòng PV");
  }
});

for (const mode of ["create", "update"] as const) {
  for (const scenario of [
    "send",
    "explicit-complete",
    "completed-result-edit",
    "completed-unrelated-save",
    "draft-save",
  ] as const) {
    if (mode === "create" && scenario.startsWith("completed-")) continue;
    for (const [result, expected] of outcomes) {
      test(`${mode}/${scenario} evaluation: ${result}`, async (t) => {
        process.env.JWT_SECRET ||=
          "evaluation-mutation-test-secret-at-least-32-characters";
        const { createRecordService, updateRecordService } =
          await import("../modules/records/record.mutation.service.js");
        const data = {
          candidateId: "candidate",
          interviewId: "interview",
          interviewer: "Interviewer",
          round: "Vòng 1",
          notes: "Completed interview evaluation",
          result,
          ...Object.fromEntries(Array.from({ length: 15 }, (_, i) => [`score${i}`, 4])),
        };
        let evaluation = {
          id: "evaluation",
          code: "DG-TEST",
          module: "evaluations",
          data: {
            ...data,
            notes:
              scenario === "completed-unrelated-save" ? "Previous notes" : data.notes,
            result:
              scenario === "completed-result-edit"
                ? interviewDecisions[(interviewDecisions.indexOf(result) + 1) % 3]
                : result,
          },
          status: scenario.startsWith("completed-") ? "Đã hoàn thành" : "Bản nháp",
          version: 1,
          created_by: 1,
        };
        const candidate = {
          id: "candidate",
          code: "UV-TEST",
          module: "candidates",
          data: { name: "Candidate" },
          status: "Đã lên lịch phỏng vấn",
        };
        const interview = {
          id: "interview",
          module: "interviews",
          status: "Đã hoàn thành",
          data: {
            candidateId: "candidate",
            round: "Vòng 1",
            interviewerEmail: "interviewer@example.com",
          },
        };
        const writes: { sql: string; values: any[] }[] = [];
        const execute = async (sql: string, values: any[] = []) => {
          if (sql === "SELECT * FROM records WHERE id=?") {
            const record = [candidate, interview, evaluation].find(
              (row) => row.id === values[0],
            );
            assert.ok(record, `Unexpected record lookup: ${values[0]}`);
            return [[record]];
          }
          if (
            (sql.startsWith("SELECT * FROM candidates") ||
              sql.startsWith("SELECT * FROM interviews")) &&
            sql.includes("FOR UPDATE")
          )
            return [[sql.includes("module='candidates'") ? candidate : interview]];
          if (sql.startsWith("SELECT id FROM records WHERE module='offers'")) return [[]];
          if (sql === "SELECT name,data FROM users WHERE email=?")
            return [[{ name: "Interviewer", data: {} }]];
          if (sql === "SELECT id FROM users WHERE role='HR' AND active=TRUE")
            return [[{ id: 2 }]];
          writes.push({ sql, values });
          if (sql.startsWith("INSERT INTO `evaluations`")) {
            evaluation = {
              ...evaluation,
              id: values[0],
              code: values[1],
              data: JSON.parse(values[3]),
              status: values[4],
            };
          } else if (sql.startsWith("UPDATE `evaluations` SET data=")) {
            assert.equal(values[2], evaluation.id);
            assert.equal(values[3], 1);
            evaluation = {
              ...evaluation,
              data: JSON.parse(values[0]),
              status: values[1],
              version: 2,
            };
          } else if (
            !sql.startsWith("UPDATE candidates SET status=") &&
            !sql.startsWith("INSERT INTO audit_logs") &&
            !sql.startsWith("INSERT INTO notifications")
          ) {
            assert.fail(`Unexpected SQL: ${sql}`);
          }
          return [{ affectedRows: 1 }];
        };
        const lifecycle: string[] = [];
        const connection = {
          execute,
          beginTransaction: async () => {
            lifecycle.push("begin");
          },
          commit: async () => {
            lifecycle.push("commit");
          },
          rollback: async () => {
            lifecycle.push("rollback");
          },
          release: () => {
            lifecycle.push("release");
          },
        };
        t.mock.method(pool, "execute", execute);
        t.mock.method(pool, "getConnection", async () => connection);
        const req = {
          params: { module: "evaluations", id: "evaluation" },
          user: { id: 1, role: "ADMIN" },
          body: {
            data,
            send: scenario === "send",
            version: 1,
            ...(scenario === "explicit-complete" ? { status: "Đã hoàn thành" } : {}),
          },
        } as unknown as AuthRequest;
        const saved = await (
          mode === "create" ? createRecordService : updateRecordService
        )(req);
        assert.ok("status" in saved && "data" in saved && "code" in saved);
        assert.equal(
          saved.status,
          scenario === "draft-save" ? "Bản nháp" : "Đã hoàn thành",
        );
        assert.equal(saved.data.result, result);
        assert.equal(saved.data.notes, data.notes);
        assert.deepEqual(
          writes
            .filter(({ sql }) => sql.startsWith("UPDATE candidates SET status="))
            .map(({ values }) => values),
          scenario === "draft-save" ? [] : [[expected, "candidate"]],
        );
        assert.deepEqual(
          writes
            .filter(({ sql }) => sql.startsWith("INSERT INTO notifications"))
            .map(({ values }) => values),
          scenario === "completed-unrelated-save" || scenario === "draft-save"
            ? []
            : [[2, `${saved.code}: Đã gửi đánh giá ứng viên`, saved.id, "evaluations"]],
        );
        assert.equal(
          writes.some(
            ({ sql, values }) =>
              sql.includes("'send_evaluation'") &&
              values[0] === saved.id &&
              values[1] === 1,
          ),
          scenario !== "completed-unrelated-save" && scenario !== "draft-save",
        );
        assert.deepEqual(lifecycle, ["begin", "commit", "release"]);
      });
    }
  }
}
