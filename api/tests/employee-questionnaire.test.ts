import { test, mock } from "node:test";
import assert from "node:assert/strict";
import type { PoolConnection } from "mysql2/promise";
import { dataSchema, moduleMap, can, publicEmployeeDocuments } from "../shared/domain.js";
import { dataSchema as frontendSchema } from "../../frontend/src/shared/domain.js";
import { mergeEmployeeFileEdit as frontendMerge } from "../../frontend/src/shared/policies/record-data.js";
import { employeeQuestionnaireFields } from "../shared/modules/employee-questionnaire.js";
import {
  inheritReference,
  mergeEmployeeFileEdit,
  projectRecord,
} from "../shared/policies/record-data.js";
import { saveEmployeeFile } from "../modules/employee-documents/employee-documents.service.js";
import { pool } from "../database/mysql.js";
import {
  createRecordService,
  updateRecordService,
} from "../modules/records/record.mutation.service.js";
import type { AuthRequest } from "../middleware/auth.js";

const answers = Object.fromEntries(
  employeeQuestionnaireFields.map((field) => [
    field.key,
    field.type === "number"
      ? 2000
      : field.type === "date"
        ? "2000-02-29"
        : field.type === "email"
          ? "questionnaire@example.invalid"
          : field.options?.[0] ||
            (field.key === "personalPhone" ? "+12025550100" : `Answer ${field.key}`),
  ]),
);

test("explicit null clears optional years across form schema, JSON, API schema and edit merge; omitted years survive", () => {
  const years = employeeQuestionnaireFields.filter((field) => field.type === "number");
  assert.equal(years.length, 4);
  for (const workflow of [undefined, 1]) {
    for (const cleared of years) {
      const existing = {
        candidateId: "candidate",
        ...answers,
        documentWorkflowVersion: workflow,
      };
      // RecordForm's blank optional numeric input is null, not undefined (which JSON drops).
      const formData = frontendSchema("employeeFiles", true).parse({
        candidateId: "candidate",
        [cleared.key]: null,
      });
      const serialized = JSON.stringify(formData);
      assert.equal(JSON.parse(serialized)[cleared.key], null);
      const apiData = dataSchema("employeeFiles", true).parse(JSON.parse(serialized));
      for (const merge of [mergeEmployeeFileEdit, frontendMerge]) {
        const saved = JSON.parse(JSON.stringify(merge(existing, apiData)));
        assert.equal(Object.hasOwn(saved, cleared.key), false, cleared.key);
        for (const retained of years.filter((field) => field.key !== cleared.key))
          assert.equal(saved[retained.key], answers[retained.key], retained.key);
        const reopened = frontendSchema("employeeFiles", true).parse(saved);
        assert.equal(reopened[cleared.key], undefined);
        const unchanged = merge(existing, {
          candidateId: "candidate",
          [cleared.key]: undefined,
        });
        assert.equal(unchanged[cleared.key], answers[cleared.key]);
      }
    }
  }
});

test("questionnaire has four source sections, 61 optional answers including declaration and only candidate link required", () => {
  assert.equal(employeeQuestionnaireFields.length, 61);
  assert.equal(new Set(employeeQuestionnaireFields.map((f) => f.section)).size, 4);
  assert.equal(new Set(employeeQuestionnaireFields.map((f) => f.key)).size, 61);
  assert.deepEqual(
    moduleMap.employeeFiles.fields.filter((f) => f.required).map((f) => f.key),
    ["candidateId"],
  );
  assert.deepEqual(dataSchema("employeeFiles").parse({ candidateId: "candidate" }), {
    candidateId: "candidate",
  });
  assert.equal(dataSchema("employeeFiles").safeParse({}).success, false);
  const empty = Object.fromEntries(
    employeeQuestionnaireFields.map((f) => [f.key, f.type === "number" ? undefined : ""]),
  );
  assert.equal(
    dataSchema("employeeFiles").safeParse({ candidateId: "candidate", ...empty }).success,
    true,
  );
});

test("all optional answers survive validation, edits, service serialization and authenticated projection", async () => {
  const input = { candidateId: "candidate", ...answers };
  const parsed = dataSchema("employeeFiles").parse(input);
  assert.deepEqual(parsed, input);
  assert.deepEqual(frontendSchema("employeeFiles").parse(input), parsed);
  const inherited = inheritReference("employeeFiles", parsed, {
    name: "Canonical candidate",
    birthName: "Must not copy",
  });
  assert.equal(inherited.name, "Canonical candidate");
  assert.equal(inherited.birthName, answers.birthName);
  for (const workflow of [undefined, 1]) {
    const existing = {
      ...inherited,
      documentWorkflowVersion: workflow,
      documentChecklistVersion: 2,
      employeeDocuments: { 4: { fileId: "retained", status: "approved", revision: 2 } },
      documentRequestTokenHash: "private",
      acceptedOfferId: "accepted",
      doc0: true,
    };
    const edited = mergeEmployeeFileEdit(
      existing,
      dataSchema("employeeFiles", true).parse({
        candidateId: "candidate",
        notes: "Updated notes",
        company2MainTasks: "Updated tasks",
      }),
    );
    let stored: any;
    const conn = {
      execute: async (_sql: string, params: any[]) => {
        stored = JSON.parse(params[0]);
        return [{}];
      },
    } as unknown as PoolConnection;
    await saveEmployeeFile(conn, { id: "dossier" } as any, edited);
    const projected = projectRecord({
      module: "employeeFiles",
      data: stored,
    } as any).data;
    for (const [key, value] of Object.entries(answers))
      assert.equal(
        projected[key],
        key === "company2MainTasks" ? "Updated tasks" : value,
        key,
      );
    assert.equal(stored.documentRequestTokenHash, "private");
    assert.equal(stored.acceptedOfferId, "accepted");
    assert.equal(stored.employeeDocuments[4].fileId, "retained");
    assert.equal(projected.documentRequestTokenHash, undefined);
    assert.equal(mergeEmployeeFileEdit(edited, { birthName: "" }).birthName, "");
  }
});

test("generic input cannot forge identity, document approvals, tokens or derived totals", () => {
  const forged = {
    name: "Forged",
    candidateCode: "Forged",
    submittedCount: 8,
    progress: 100,
    doc5: true,
    employeeDocuments: { 5: { status: "approved" } },
    documentWorkflowVersion: 99,
    documentChecklistVersion: 99,
    documentRequestTokenHash: "Forged",
    acceptedOfferId: "Forged",
  };
  assert.deepEqual(
    dataSchema("employeeFiles").parse({ candidateId: "candidate", ...forged }),
    { candidateId: "candidate" },
  );
  const existing = {
    candidateId: "candidate",
    name: "Canonical",
    candidateCode: "UV-1",
    documentWorkflowVersion: 1,
    documentChecklistVersion: 2,
    employeeDocuments: {},
    acceptedOfferId: "accepted",
    documentRequestTokenHash: "private",
  };
  const merged = mergeEmployeeFileEdit(existing, forged);
  assert.equal(merged.name, "Canonical");
  assert.equal(merged.candidateCode, "UV-1");
  assert.equal(merged.progress, 0);
  assert.equal(merged.submittedCount, 0);
  assert.equal(merged.doc5, false);
  assert.equal(merged.acceptedOfferId, "accepted");
  assert.equal(merged.documentRequestTokenHash, "private");
  const legacy = {
    ...existing,
    documentWorkflowVersion: undefined,
    doc0: true,
    progress: 25,
  };
  assert.deepEqual(mergeEmployeeFileEdit(legacy, forged), legacy);
});

test("bounded validation accepts free Other answers and rejects malformed optional values", () => {
  for (const schema of [dataSchema("employeeFiles"), frontendSchema("employeeFiles")]) {
    for (const [key, value] of Object.entries({
      personalEmail: "invalid",
      birthDate: "2001-02-29",
      child1BirthDate: "2001-13-01",
      identityIssuedOn: "yesterday",
      graduationYear: 2000.5,
      fatherBirthYear: 1899,
      motherBirthYear: 2101,
      personalPhone: "invalid",
      professionalCertificate: "Maybe",
      birthName: "x".repeat(501),
      otherChildren: "x".repeat(12001),
    }))
      assert.equal(
        schema.safeParse({ candidateId: "candidate", [key]: value }).success,
        false,
        key,
      );
    assert.equal(
      schema.safeParse({ candidateId: "candidate", birthDate: "2999-01-01" }).success,
      false,
    );
    assert.equal(
      schema.safeParse({
        candidateId: "candidate",
        maritalStatus: "Khác: tự mô tả",
        bankName: "Another bank",
        company1Title: "Another title",
      }).success,
      true,
    );
  }
});

test("existing dossier permissions and public document allowlist exclude questionnaire exposure", () => {
  for (const role of ["HR", "ADMIN"])
    assert.equal(can(role, "employeeFiles", "edit"), true);
  assert.equal(can("DIRECTOR", "employeeFiles", "view"), true);
  for (const role of ["DIRECTOR", "DEPT_MANAGER", "INTERVIEWER", "PUBLIC"])
    assert.equal(can(role, "employeeFiles", "edit"), false);
  for (const role of ["DEPT_MANAGER", "INTERVIEWER", "PUBLIC"])
    assert.equal(can(role, "employeeFiles", "view"), false);
  const publicData = publicEmployeeDocuments(
    { ...answers, documentWorkflowVersion: 1 },
    "NV-1",
    "Chưa đủ hồ sơ",
  );
  for (const key of Object.keys(answers))
    assert.equal(Object.hasOwn(publicData, key), false, key);
});

test("generic dossier create/update persists every answer and protects workflow state for current and legacy records", async () => {
  let stored: any;
  const candidate = {
    id: "candidate",
    code: "UV-canonical",
    module: "candidates",
    status: "Chuẩn bị hội nhập",
    data: { name: "Canonical identity" },
  };
  const offer = {
    id: "offer",
    module: "offers",
    status: "Được chấp nhận",
    data: { offerSentAt: "sent", offerResponse: { answer: "accepted" } },
  };
  const execute = mock.method(pool, "execute", (async (_sql: string, params: any[]) => [
    [params[0] === "candidate" ? candidate : stored],
    [],
  ]) as any);
  const connection = {
    beginTransaction: async () => {},
    commit: async () => {},
    rollback: async () => {},
    release: () => {},
    execute: async (sql: string, params: any[]) => {
      if (sql.includes("module='candidates'")) return [[candidate], []];
      if (sql.includes("module='offers'")) return [[offer], []];
      if (sql.startsWith("INSERT INTO `employee_files`"))
        stored = {
          id: params[0],
          code: params[1],
          module: params[2],
          data: JSON.parse(params[3]),
          status: params[4],
          version: 1,
        };
      else if (sql.startsWith("UPDATE employee_files") || sql.startsWith("UPDATE `employee_files`")) {
        assert.equal(params[3], stored.version);
        stored = {
          ...stored,
          data: JSON.parse(params[0]),
          status: params[1],
          version: stored.version + 1,
        };
      } else assert.ok(sql.startsWith("INSERT INTO audit_logs"), sql);
      return [{ affectedRows: 1 }, []];
    },
  };
  const getConnection = mock.method(
    pool,
    "getConnection",
    (async () => connection) as any,
  );
  const request = {
    user: { id: 7, role: "HR" },
    permissions: { employeeFiles: { view: true, create: true, edit: true } },
    params: { module: "employeeFiles" },
    body: {
      data: {
        candidateId: "candidate",
        ...answers,
        name: "Forged",
        doc4: true,
        submittedCount: 8,
      },
    },
  } as unknown as AuthRequest;
  try {
    const created = (await createRecordService(request)) as any;
    assert.equal(created.data.name, candidate.data.name);
    assert.equal(created.data.candidateCode, candidate.code);
    assert.equal(created.data.birthName, answers.birthName);
    assert.equal(created.data.progress, 0);
    assert.equal(created.data.submittedCount, 0);
    assert.equal(created.data.acceptedOfferId, "offer");
    request.params.id = created.id;
    // An existing candidate remains editable after progressing beyond new-hire eligibility.
    candidate.status = "Đang làm việc";
    for (const workflow of [1, undefined]) {
      stored.data.documentWorkflowVersion = workflow;
      stored.data.employeeDocuments = { 4: { fileId: "retained", status: "approved" } };
      stored.data.documentRequestTokenHash = "private";
      request.body = {
        version: stored.version,
        data: {
          candidateId: "candidate",
          notes: "Updated",
          birthName: "Independent birth name",
          name: "Forged",
          candidateCode: "Forged",
          doc4: false,
          employeeDocuments: {},
          documentRequestTokenHash: "Forged",
          acceptedOfferId: "Forged",
        },
      };
      const updated = (await updateRecordService(request)) as any;
      for (const [key, value] of Object.entries(answers))
        assert.equal(
          updated.data[key],
          key === "birthName" ? "Independent birth name" : value,
          key,
        );
      assert.equal(updated.data.name, candidate.data.name);
      assert.equal(updated.data.candidateCode, candidate.code);
      assert.equal(updated.data.employeeDocuments[4].fileId, "retained");
      assert.equal(stored.data.documentRequestTokenHash, "private");
      assert.equal(stored.data.acceptedOfferId, "offer");
      await assert.rejects(updateRecordService(request), { status: 409 });
    }
  } finally {
    execute.mock.restore();
    getConnection.mock.restore();
  }
});
