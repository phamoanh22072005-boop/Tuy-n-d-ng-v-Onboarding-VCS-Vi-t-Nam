import "../config/load-env.js";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import bcrypt from "bcryptjs";
import { pool, parseJson } from "../database/mysql.js";
import { recordTable } from "../database/record-tables.mjs";
import { uploadDir } from "../config/env.js";
import {
  departments,
  deriveEmployeeDocuments,
  deriveHandover,
  employeeDocumentSlots,
  probationTemplateEvaluationSchema,
  probationTemplateHrSchema,
  vietnamToday,
  type Data,
} from "../shared/domain.js";

if (process.env.NODE_ENV === "production" || process.env.SEED_DEMO !== "true") {
  await pool.end();
  throw new Error("Chỉ chạy demo trong development với SEED_DEMO=true.");
}

const marker = "onboarding-evaluation-demo-v1";
const demoPassword = "Vcs@2026Demo!";
const department = departments[2];
const cases = [
  {
    number: "01",
    name: "Nguyễn An Khang",
    position: "QA Engineer",
    stage: "department",
    recommendation: "pass",
  },
  {
    number: "02",
    name: "Trần Minh Thư",
    position: "Frontend Developer",
    stage: "hr",
    recommendation: "pass",
  },
  {
    number: "03",
    name: "Lê Gia Huy",
    position: "Backend Developer",
    stage: "hr",
    recommendation: "extend",
  },
  {
    number: "04",
    name: "Phạm Bảo Ngọc",
    position: "Business Analyst",
    stage: "assessed",
    recommendation: "pass",
  },
];
const today = vietnamToday();
const dueDate = new Date(`${today}T00:00:00Z`);
dueDate.setUTCDate(dueDate.getUTCDate() - 1);
const due = dueDate.toISOString().slice(0, 10);
const startDate = new Date(`${due}T00:00:00Z`);
startDate.setUTCDate(startDate.getUTCDate() - 59);
const start = startDate.toISOString().slice(0, 10);
const at = new Date(`${due}T09:00:00+07:00`).toISOString();
const conn = await pool.getConnection();
let locked = false;
try {
  const [locks]: any = await conn.query(
    "SELECT GET_LOCK(CONCAT(DATABASE(), ':evaluation-demo'), 15) acquired",
  );
  if (Number(locks[0].acquired) !== 1)
    throw new Error("Có phiên tạo demo khác đang chạy.");
  locked = true;
  await conn.beginTransaction();
  const users: Record<string, { id: number; name: string }> = {};
  for (const [username, name, role] of [
    ["demo_hr", "HR đánh giá (DEMO)", "HR"],
    ["demo_manager", "Trưởng phòng Công nghệ (DEMO)", "DEPT_MANAGER"],
  ]) {
    const [roles]: any = await conn.execute(
      "SELECT active,permissions FROM roles WHERE code=?",
      [role],
    );
    const permissions = roles[0] && parseJson(roles[0].permissions);
    if (
      !roles[0]?.active ||
      !permissions?.onboarding?.view ||
      !permissions?.onboarding?.edit
    )
      throw new Error(`Vai trò ${role} cần đang hoạt động và có quyền xem/sửa hội nhập.`);
    const [existing]: any = await conn.execute(
      "SELECT id,name,role,active,data FROM users WHERE username=?",
      [username],
    );
    if (existing.length) {
      if (
        parseJson(existing[0].data)?.demoDataset !== marker ||
        existing[0].role !== role ||
        !existing[0].active
      )
        throw new Error(
          `Tài khoản ${username} đã tồn tại với cấu hình khác; không thay đổi.`,
        );
      users[username] = existing[0];
    } else {
      const [result]: any = await conn.execute(
        "INSERT INTO users(username,name,email,password_hash,role,department,data) VALUES(?,?,?,?,?,?,?)",
        [
          username,
          name,
          `${username}@example.com`,
          await bcrypt.hash(demoPassword, 12),
          role,
          department,
          JSON.stringify({ demoDataset: marker }),
        ],
      );
      users[username] = { id: result.insertId, name };
    }
  }
  const hr = users.demo_hr;
  const manager = users.demo_manager;
  const fileId = "eb254dbe-1a46-4cd5-a7b0-48904c55aa11";
  const storedName = "evaluation-demo-note.txt";
  const content =
    "DEMO ONLY - Synthetic placeholder for required documents. Not a real identity, contract or medical document.\n";
  await mkdir(uploadDir, { recursive: true });
  try {
    await writeFile(path.join(uploadDir, storedName), content, { flag: "wx" });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
  }
  const [files]: any = await conn.execute("SELECT stored_name FROM files WHERE id=?", [
    fileId,
  ]);
  if (files.length && files[0].stored_name !== storedName)
    throw new Error("File demo trùng định danh; không thay đổi.");
  if (!files.length)
    await conn.execute(
      "INSERT INTO files(id,original_name,stored_name,mime,size,uploaded_by) VALUES(?,?,?,?,?,?)",
      [
        fileId,
        "DEMO-document-placeholder.txt",
        storedName,
        "text/plain",
        Buffer.byteLength(content),
        hr.id,
      ],
    );

  const summary: object[] = [];
  for (const item of cases) {
    const codes = ["UV", "OF", "HS", "HN"].map(
      (prefix) => `${prefix}-DEMO-EVAL-${item.number}`,
    );
    const [existing]: any = await conn.execute(
      "SELECT id,code,data FROM records WHERE code IN (?,?,?,?)",
      codes,
    );
    if (existing.length) {
      if (
        existing.length !== 4 ||
        existing.some((row: any) => parseJson(row.data)?.demoDataset !== marker)
      )
        throw new Error(
          `Nhóm ${item.number} trùng mã hoặc chưa đủ dữ liệu; không ghi đè.`,
        );
      summary.push({ code: codes[3], result: "preserved", name: `${item.name} (DEMO)` });
      continue;
    }
    const [candidateId, offerId, dossierId, onboardingId] = codes.map(() => randomUUID());
    const shared = {
      demoDataset: marker,
      name: `${item.name} (DEMO)`,
      department,
      position: item.position,
    };
    async function insert(
      module: string,
      id: string,
      code: string,
      data: Data,
      status: string,
      version = 1,
    ) {
      await conn.execute(
        `INSERT INTO ${recordTable(module)}(id,code,module,data,status,created_by,version) VALUES(?,?,?,?,?,?,?)`,
        [id, code, module, JSON.stringify(data), status, hr.id, version],
      );
    }
    await insert(
      "candidates",
      candidateId,
      codes[0],
      {
        ...shared,
        email: `evaluation-demo-${item.number}@example.com`,
        birthDate: "1998-05-15",
        source: "Khác",
        notes: "Hồ sơ giả lập để thử đánh giá hội nhập. Không liên hệ thực tế.",
      },
      "Đang hội nhập",
    );
    await insert(
      "offers",
      offerId,
      codes[1],
      {
        ...shared,
        candidateId,
        startDate: start,
        probationStart: start,
        probationEnd: due,
        probationMonths: 2,
        probationSalary: 15000000,
        salary: 18000000,
        contract: "Thử việc",
        managerName: manager.name,
        offerSentAt: at,
        offerResponse: {
          answer: "accepted",
          source: "hr",
          at,
          notes: "Xác nhận giả lập, không gửi email.",
        },
      },
      "Được chấp nhận",
    );
    const documents = Object.fromEntries(
      employeeDocumentSlots({ documentChecklistVersion: 2 }).map((slot) => [
        slot.index,
        {
          fileId,
          name: "DEMO-document-placeholder.txt",
          status: "approved",
          submittedAt: at,
          revision: 1,
          reviewedAt: at,
          reviewedBy: hr.name,
          note: "Tài liệu minh họa, không phải chứng từ thật.",
        },
      ]),
    );
    await insert(
      "employeeFiles",
      dossierId,
      codes[2],
      deriveEmployeeDocuments({
        ...shared,
        candidateId,
        acceptedOfferId: offerId,
        birthDate: "1998-05-15",
        documentWorkflowVersion: 1,
        documentChecklistVersion: 2,
        employeeDocuments: documents,
      }),
      "Đã đủ hồ sơ",
    );
    const employeeInfo = {
      name: shared.name,
      birthDate: "1998-05-15",
      position: item.position,
      department,
      manager: manager.name,
      probationMonths: 2,
      probationStart: start,
      probationEnd: due,
      probationSalary: 15000000,
    };
    const evaluation = {
      ...probationTemplateEvaluationSchema.parse({
        formVersion: 2,
        employeeInfo,
        ratings: ["good", "good", "excellent", "good", "yes"].map((completion) => ({
          completion,
        })),
        overallRating: item.recommendation === "extend" ? "Đạt" : "Tốt",
        professionalKnowledge:
          "Nắm được quy trình sản phẩm, áp dụng kiến thức chuyên môn vào nhiệm vụ được giao.",
        skills: "Phân tích yêu cầu, sử dụng công cụ và trình bày kết quả rõ ràng.",
        attitude: "Chủ động học hỏi, đúng giờ và có trách nhiệm với công việc.",
        outstandingAbilities: "Phát hiện vấn đề và đề xuất cách xử lý sớm.",
        strengths: "Hoàn thành công việc đúng hạn, phối hợp tốt với đồng nghiệp.",
        improvements:
          item.recommendation === "extend"
            ? "Cần nâng khả năng xử lý công việc độc lập và quản lý tiến độ."
            : "Cần bổ sung tài liệu bàn giao chi tiết hơn.",
        developmentAbility: "Tiếp thu phản hồi và có kế hoạch cải thiện hằng tuần.",
        teamIntegration: "Phối hợp tốt với các thành viên trong nhóm.",
        futureDirection: "Phát triển chuyên môn theo vị trí công việc.",
        trainingSupport: "Đào tạo thêm về quy trình kiểm soát chất lượng.",
        salaryProposal: "Giữ mức lương theo offer.",
        notes: "Đánh giá giả lập phục vụ hướng dẫn thao tác.",
        recommendation: item.recommendation,
      }),
      by: manager.name,
      at,
      reportCount: 1,
      version: 2,
      total: null,
    };
    const hrAssessment = {
      ...probationTemplateHrSchema.parse({
        formVersion: 2,
        workAgreement: "agree",
        workReason: "",
        competencyAgreement: "agree",
        competencyReason: "",
        comments:
          "Nhân viên đáp ứng yêu cầu công việc, hòa nhập tốt. Đề xuất ký hợp đồng chính thức (dữ liệu DEMO).",
        recommendation: "pass",
      }),
      by: hr.name,
      at,
      reportCount: 1,
      departmentEvaluatedAt: at,
      departmentEvaluationVersion: 2,
    };
    const handovers = Object.fromEntries(
      ["equipment", "account"].map((kind) => [
        kind,
        {
          description: kind === "equipment" ? "Laptop DEMO" : "Tài khoản làm việc DEMO",
          reference: `DEMO-${kind}-${item.number}`,
          owner: manager.name,
          recipient: shared.name,
          notes: "Bàn giao giả lập",
          status: "received",
          deliveredAt: at,
          receivedAt: at,
          deliveredBy: hr.name,
          recordedBy: hr.name,
          receiptNote: "Đã nhận (DEMO)",
        },
      ]),
    );
    await insert(
      "onboarding",
      onboardingId,
      codes[3],
      deriveHandover({
        ...shared,
        candidateId,
        acceptedOfferId: offerId,
        planName: `DEMO · Đánh giá hội nhập ${item.number}`,
        manager: manager.name,
        managerId: manager.id,
        managerName: manager.name,
        managerEmail: "demo_manager@example.com",
        startDate: start,
        probationDueOn: due,
        handoverWorkflowVersion: 1,
        probationWorkflowVersion: 1,
        task0: true,
        task2: true,
        task3: true,
        handovers,
        probationReports: [
          {
            id: randomUUID(),
            at,
            source: "hr-assisted",
            recordedBy: hr.name,
            results:
              "Hoàn thành các nhiệm vụ thử việc và phối hợp triển khai tính năng mẫu.",
            difficulties: "Cần thêm thời gian làm quen tài liệu nội bộ.",
            proposals: "Đào tạo chuyên môn bổ sung.",
          },
        ],
        ...(item.stage !== "department" ? { probationEvaluation: evaluation } : {}),
        ...(item.stage === "assessed" ? { probationHrAssessment: hrAssessment } : {}),
      }),
      "Đang hội nhập",
      item.stage === "assessed" ? 3 : item.stage === "hr" ? 2 : 1,
    );
    await conn.execute(
      "INSERT INTO audit_logs(record_id,actor_id,action,details) VALUES(?,?,?,?)",
      [
        onboardingId,
        hr.id,
        "seed_evaluation_demo",
        JSON.stringify({ demoDataset: marker, stage: item.stage }),
      ],
    );
    summary.push({
      code: codes[3],
      result: "created",
      name: shared.name,
      stage: item.stage,
    });
  }
  await conn.commit();
  console.log(
    JSON.stringify(
      {
        dataset: marker,
        probationEnd: due,
        accounts: Object.keys(users),
        records: summary,
      },
      null,
      2,
    ),
  );
} catch (error) {
  await conn.rollback();
  throw error;
} finally {
  if (locked)
    await conn.query("SELECT RELEASE_LOCK(CONCAT(DATABASE(), ':evaluation-demo'))");
  conn.release();
  await pool.end();
}
