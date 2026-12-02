import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import mysql from "mysql2/promise";
import { migrateRecords } from "../database/migrate-records.mjs";
import { recordTable } from "../database/record-tables.mjs";
import {
  employeeDocumentSlots,
  probationNarrativeFields,
  vietnamToday,
  workingHours,
} from "../shared/domain.js";

// Explicit isolated endpoint; this test never uses the application's configured DB.
test(
  "isolated MySQL: expiry, fixed hours, interviewer title and manager save/send persist through real HTTP",
  {
    skip: !process.env.BUGFIX_TEST_MYSQL_URL,
  },
  async () => {
    const endpoint = new URL(process.env.BUGFIX_TEST_MYSQL_URL!);
    assert.ok(["localhost", "127.0.0.1"].includes(endpoint.hostname));
    const schema = `vcs_bugfix_${randomUUID().replaceAll("-", "")}`;
    const connectionOptions = {
      host: endpoint.hostname,
      port: Number(endpoint.port || 3306),
      user: decodeURIComponent(endpoint.username),
      password: decodeURIComponent(endpoint.password),
    };
    const conn = await mysql.createConnection({
      ...connectionOptions,
      multipleStatements: true,
    });
    let server: Server | undefined;
    let appPool: typeof import("../database/mysql.js").pool | undefined;
    try {
      await conn.query(`CREATE DATABASE \`${schema}\` CHARACTER SET utf8mb4`);
      await conn.query(`USE \`${schema}\``);
      await conn.query(
        await readFile(new URL("../sql/schema.sql", import.meta.url), "utf8"),
      );
      await migrateRecords(conn);
      Object.assign(process.env, {
        DB_HOST: connectionOptions.host,
        DB_PORT: String(connectionOptions.port),
        DB_USER: connectionOptions.user,
        DB_PASSWORD: connectionOptions.password,
        DB_NAME: schema,
      });
      const { pool } = await import("../database/mysql.js");
      appPool = pool;
      const { default: bcrypt } = await import("bcryptjs");
      const password = "Isolated-fixture-2026";
      const hash = await bcrypt.hash(password, 4);
      for (const [id, role, username] of [
        [1, "ADMIN", "fixture-admin"],
        [2, "DEPT_MANAGER", "fixture-manager"],
        [3, "HR", "fixture-hr"],
      ] as const) {
        await conn.execute("INSERT INTO roles(code,name,permissions) VALUES(?,?,?)", [
          role,
          role,
          JSON.stringify({
            onboarding: { view: true, edit: true },
            evaluations: { view: true, create: true, edit: true },
          }),
        ]);
        await conn.execute(
          "INSERT INTO users(id,username,name,email,password_hash,role,department,data) VALUES(?,?,?,?,?,?,?,?)",
          [
            id,
            username,
            username,
            `${username}@example.com`,
            hash,
            role,
            "Phòng Công nghệ",
            JSON.stringify({ title: "Trưởng phòng" }),
          ],
        );
      }
      const insert = async (module: string, code: string, data: any, status: string) => {
        const id = randomUUID();
        await conn.execute(
          `INSERT INTO ${recordTable(module)}(id,code,data,status,created_by) VALUES(?,?,?,?,1)`,
          [id, code, JSON.stringify(data), status],
        );
        return id;
      };
      const yesterday = vietnamToday(Date.now() - 86400000);
      const today = vietnamToday();
      const tomorrow = vietnamToday(Date.now() + 86400000);
      const expired = await insert(
        "jobs",
        "TD-EXPIRED",
        { endDate: yesterday },
        "Đang đăng tuyển",
      );
      const current = await insert(
        "jobs",
        "TD-TODAY",
        { endDate: today },
        "Đang đăng tuyển",
      );
      const draft = await insert("jobs", "TD-DRAFT", { endDate: yesterday }, "Bản nháp");
      const positionId = await insert(
        "positions",
        "VT-FIX",
        { name: "Kỹ sư", department: "Phòng Công nghệ" },
        "Đang sử dụng",
      );
      const candidateId = await insert(
        "candidates",
        "UV-ONBOARD",
        { name: "Nhân viên kiểm thử", position: "Kỹ sư", department: "Phòng Công nghệ" },
        "Đang hội nhập",
      );
      const offerId = await insert(
        "offers",
        "OF-FIX",
        {
          candidateId,
          offerSentAt: "2020-01-01",
          offerResponse: { answer: "accepted" },
          probationMonths: 2,
          probationStart: "2020-01-01",
          probationEnd: "2020-02-29",
          probationSalary: 15000000,
        },
        "Được chấp nhận",
      );
      await insert(
        "employeeFiles",
        "HS-FIX",
        {
          candidateId,
          acceptedOfferId: offerId,
          documentWorkflowVersion: 1,
          documentChecklistVersion: 2,
          employeeDocuments: Object.fromEntries(
            employeeDocumentSlots({})
              .filter((slot) => slot.required)
              .map((slot) => [
                slot.index,
                { fileId: `fixture-${slot.index}`, status: "approved" },
              ]),
          ),
        },
        "Đã đủ hồ sơ",
      );
      const onboardingId = await insert(
        "onboarding",
        "HN-FIX",
        {
          candidateId,
          acceptedOfferId: offerId,
          manager: "2",
          name: "Nhân viên kiểm thử",
          position: "Kỹ sư",
          department: "Phòng Công nghệ",
          startDate: "2020-01-01",
          probationWorkflowVersion: 1,
          handoverWorkflowVersion: 1,
          handovers: {
            account: { status: "received" },
            equipment: { status: "received" },
          },
          task0: true,
          task1: true,
          task2: true,
          task3: true,
          probationReports: [{ id: "report", results: "Hoàn tất" }],
        },
        "Đang hội nhập",
      );
      const evaluationCandidate = await insert(
        "candidates",
        "UV-EVAL",
        { name: "Ứng viên", position: "Kỹ sư", department: "Phòng Công nghệ" },
        "Lên lịch phỏng vấn",
      );
      const interviewId = await insert(
        "interviews",
        "PV-FIX",
        {
          candidateId: evaluationCandidate,
          interviewer: "2",
          department: "Phòng Công nghệ",
          round: "Vòng 1",
        },
        "Đã hoàn thành",
      );
      const { createApp } = await import("../app.js");
      server = createApp().listen(0, "127.0.0.1");
      await new Promise<void>((resolve) => server!.once("listening", resolve));
      const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
      let cookie = "";
      const request = async (
        path: string,
        body?: any,
        method = body ? "POST" : "GET",
      ) => {
        const response = await fetch(`${base}${path}`, {
          method,
          headers: {
            Cookie: cookie,
            "X-VCS-Request": "1",
            "Content-Type": "application/json",
          },
          body: body ? JSON.stringify(body) : undefined,
        });
        const result = await response.json();
        assert.ok(
          response.ok,
          `${method} ${path}: ${response.status} ${JSON.stringify(result)}`,
        );
        if (path === "/auth/login")
          cookie = response.headers
            .getSetCookie()
            .map((value) => value.split(";")[0])
            .join("; ");
        return result;
      };
      await request("/auth/login", { username: "fixture-admin", password });
      const jobs = await request("/records/jobs");
      assert.equal(jobs.find((row: any) => row.id === expired).status, "Đã đóng");
      const [stored] = await conn.execute<any[]>(
        "SELECT id,status,version FROM job_postings",
      );
      assert.equal(stored.find((row) => row.id === expired).version, 2);
      assert.equal(stored.find((row) => row.id === current).status, "Đang đăng tuyển");
      assert.equal(stored.find((row) => row.id === draft).status, "Bản nháp");
      const publicJobs = await request("/public/jobs");
      assert.deepEqual(
        publicJobs.map((row: any) => row.id),
        [current],
      );
      assert.equal(publicJobs[0].data.workingHours, workingHours);
      const authored = await request("/records/jobs", {
        status: "Đang đăng tuyển",
        data: {
          name: "Tin kiểm thử",
          positionId,
          department: "Phòng Công nghệ",
          description: "Nhiệm vụ",
          requirements: "Yêu cầu",
          benefits: "Quyền lợi",
          endDate: yesterday,
          workingHours: "Giờ cũ",
        },
      });
      assert.equal(authored.status, "Đã đóng");
      assert.equal(authored.data.workingHours, workingHours);
      const edited = await request(
        `/records/jobs/${authored.id}`,
        {
          version: authored.version,
          status: "Đang đăng tuyển",
          data: { ...authored.data, endDate: tomorrow, workingHours: "Giờ khác" },
        },
        "PUT",
      );
      assert.equal(edited.data.workingHours, workingHours);
      assert.equal(edited.status, "Đang đăng tuyển");
      await request("/auth/login", { username: "fixture-manager", password });
      const options = await request("/records/evaluations/form-options");
      assert.equal(
        options.refs.interviews.find((row: any) => row.id === interviewId).data
          .interviewerTitle,
        "Trưởng phòng",
      );
      const evaluation = await request("/records/evaluations", {
        data: {
          candidateId: evaluationCandidate,
          interviewId,
          interviewer: "fixture-manager",
          round: "Vòng 1",
          notes: "Nhận xét",
          result: "Phù hợp – Đề xuất tuyển dụng",
          ...Object.fromEntries(Array.from({ length: 15 }, (_, i) => [`score${i}`, 3])),
        },
      });
      assert.equal(evaluation.data.interviewerTitle, "Trưởng phòng");
      const answers: Record<string, any> = {
        formVersion: 2,
        ratings: Array.from({ length: 5 }, (_, i) => ({
          completion: i === 4 ? "yes" : "good",
        })),
        ...Object.fromEntries(
          probationNarrativeFields.map(([key]) => [key, `Nội dung ${key}`]),
        ),
        overallRating: "Tốt",
        recommendation: "pass",
      };
      const saved = await request(`/records/onboarding/${onboardingId}/probation/draft`, {
        version: 1,
        data: answers,
      });
      assert.equal(
        saved.data.probationEvaluationDraft.professionalKnowledge,
        answers.professionalKnowledge,
      );
      assert.equal(
        saved.data.probationEvaluationDraft.employeeInfo.probationSalary,
        15000000,
      );
      const sent = await request(
        `/records/onboarding/${onboardingId}/probation/evaluate`,
        { version: saved.version, data: answers },
      );
      assert.equal(sent.data.probationEvaluation.recommendation, "pass");
      assert.equal(sent.data.probationEvaluationDraft, undefined);
      const [persisted] = await conn.execute<any[]>(
        "SELECT data,version FROM onboarding WHERE id=?",
        [onboardingId],
      );
      const data =
        typeof persisted[0].data === "string"
          ? JSON.parse(persisted[0].data)
          : persisted[0].data;
      assert.equal(data.probationEvaluation.by, "fixture-manager");
      assert.equal(persisted[0].version, 3);
      const [notifications] = await conn.execute<any[]>(
        "SELECT * FROM notifications WHERE user_id=3 AND record_id=?",
        [onboardingId],
      );
      assert.equal(notifications.length, 1);
    } finally {
      if (server) await new Promise<void>((resolve) => server!.close(() => resolve()));
      await appPool?.end();
      assert.match(schema, /^vcs_bugfix_[a-f0-9]+$/);
      await conn.query(`DROP DATABASE IF EXISTS \`${schema}\``);
      await conn.end();
    }
  },
);
