import { test } from "node:test";
import assert from "node:assert/strict";
import { pool } from "../database/mysql.js";
import { closeExpiredJobs } from "../modules/public/job-expiry.service.js";
import { formOptions } from "../modules/records/records.controller.js";
import { derive } from "../modules/records/record.service.js";
import {
  dataSchema,
  moduleMap,
  workingHours,
  jobStatus,
  vietnamToday,
  jobDraftFromDescription,
  projectRecord,
  employeeDocumentSlots,
  employeeDocumentSummary,
  deriveEmployeeDocuments,
} from "../shared/domain.js";
import { moduleMap as frontendModules } from "../../frontend/src/shared/domain.js";

test("JD and job working hours stay fixed through configuration, saving and legacy projection", () => {
  for (const module of ["jobs", "jobDescriptions"]) {
    assert.deepEqual(moduleMap[module], frontendModules[module]);
    assert.equal(
      moduleMap[module].fields.find((f) => f.key === "workingHours")?.readOnly,
      true,
    );
    assert.equal(
      derive(module, { workingHours: "Old hours" }).workingHours,
      workingHours,
    );
    assert.equal(
      projectRecord({ module, data: { workingHours: "Old hours" } } as any).data
        .workingHours,
      workingHours,
    );
  }
  assert.equal(
    jobDraftFromDescription({ workingHours: "Old hours" }).workingHours,
    workingHours,
  );
  assert.equal(
    dataSchema("jobs").safeParse({
      name: "Job",
      positionId: "position",
      department: "Phòng Công nghệ",
      description: "Duties",
      requirements: "Skills",
      benefits: "Benefits",
      endDate: "2026-12-01",
    }).success,
    true,
  );
});

test("job expiry keeps the deadline day open and closes only published jobs using Vietnam time", async () => {
  const today = vietnamToday(Date.parse("2026-11-15T17:00:00Z"));
  assert.equal(today, "2026-11-16");
  assert.equal(jobStatus("Đang đăng tuyển", "2026-11-15", today), "Đã đóng");
  assert.equal(jobStatus("Đang đăng tuyển", today, today), "Đang đăng tuyển");
  for (const status of ["Bản nháp", "Đã đóng"])
    assert.equal(jobStatus(status, "2026-11-15", today), status);
  for (const deadline of ["", undefined, "invalid"])
    assert.equal(jobStatus("Đang đăng tuyển", deadline, today), "Đang đăng tuyển");
  const calls: any[] = [];
  await closeExpiredJobs({
    execute: async (sql: string, params: any[]) => {
      calls.push({ sql, params });
      return [{ affectedRows: 2 }, []];
    },
  } as any);
  assert.match(
    calls[0].sql,
    /UPDATE job_postings SET status='Đã đóng',version=version\+1/,
  );
  assert.match(calls[0].sql, /WHERE status='Đang đăng tuyển'/);
  assert.deepEqual(calls[0].params, [vietnamToday()]);
});

test("evaluation form options resolve title from the assigned interviewer ID even without email", async (t) => {
  const candidate = {
    id: "candidate",
    module: "candidates",
    data: { name: "Candidate" },
  };
  const interview = {
    id: "interview",
    module: "interviews",
    status: "Đã hoàn thành",
    data: { candidateId: "candidate", interviewer: "7", round: "Vòng 1" },
  };
  t.mock.method(pool, "execute", async (sql: string, params: any[]) => {
    if (sql.includes("FROM users"))
      return [
        [{ id: 7, name: "Manager", role: "DEPT_MANAGER", data: { title: "Phó phòng" } }],
        [],
      ];
    if (sql.includes("status<>")) return [[interview], []];
    return [[params[0] === "candidates" ? candidate : interview], []];
  });
  let result: any;
  await formOptions(
    {
      params: { module: "evaluations" },
      user: { id: 7, role: "DEPT_MANAGER", department: "IT" },
      permissions: { evaluations: { view: true, edit: true } },
      assignedCandidateIds: new Set(["candidate"]),
    } as any,
    {
      json: (data: any) => {
        result = data;
      },
    } as any,
  );
  assert.equal(result.refs.interviews[0].data.interviewerTitle, "Phó phòng");
  assert.deepEqual(result.users, []);
  assert.equal(moduleMap.evaluations.columns.includes("status"), false);
});

test("dossier requires portrait, ID copy and qualifications, with social insurance optional", () => {
  const slots = employeeDocumentSlots({});
  assert.deepEqual(
    slots.map((slot) => slot.index),
    [5, 6, 4, 7, 12, 8],
  );
  const employeeDocuments = Object.fromEntries(
    slots
      .filter((slot) => slot.required)
      .map((slot) => [slot.index, { fileId: `file-${slot.index}`, status: "approved" }]),
  );
  const data = { employeeDocuments };
  assert.deepEqual(employeeDocumentSummary(data), {
    progress: 100,
    status: "Đã đủ hồ sơ",
  });
  assert.equal(deriveEmployeeDocuments(data).submittedCount, 5);
  delete employeeDocuments[12];
  assert.equal(employeeDocumentSummary(data).progress, 80);
  employeeDocuments[8] = { fileId: "insurance", status: "approved" };
  assert.equal(employeeDocumentSummary(data).progress, 80);
  const legacy = employeeDocumentSlots({
    employeeDocuments: {
      0: { fileId: "old-id" },
      2: { fileId: "old-degree" },
      3: { fileId: "old-insurance" },
    },
  });
  assert.equal(legacy.find((slot) => slot.index === 4)?.document?.fileId, "old-id");
  assert.equal(legacy.find((slot) => slot.index === 7)?.document?.fileId, "old-degree");
  assert.equal(
    legacy.find((slot) => slot.index === 8)?.document?.fileId,
    "old-insurance",
  );
});
