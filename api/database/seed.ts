import "../config/load-env.js";
import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { pool, query } from "./mysql.js";
import { recordTable } from "./record-tables.mjs";
import {
  modules,
  roles,
  roleLabels,
  can,
  departments,
  approvalStates,
  type Data,
  type Role,
} from "../shared/domain.js";
if (process.env.NODE_ENV === "production" || process.env.SEED_DEMO !== "true")
  throw new Error("Demo seed disabled. Set SEED_DEMO=true in development only.");
for (const role of roles) {
  const permissions = Object.fromEntries(
    modules.map((m) => [
      m.key,
      Object.fromEntries(
        ["view", "create", "edit", "delete", "approve"].map((a) => [
          a,
          can(role, m.key, a as any),
        ]),
      ),
    ]),
  );
  await query(
    "INSERT IGNORE INTO roles (code,name,description,permissions) VALUES (?,?,?,?)",
    [role, roleLabels[role], `Vai trò ${roleLabels[role]}`, JSON.stringify(permissions)],
  );
}
const hash = await bcrypt.hash("Vcs@2026Demo!", 12);
const accounts: [string, string, Role, string][] = [
  ["hr", "Lê Thị Mỹ Hương", "HR", departments[0]],
  ["manager", "Nguyễn Minh Đức", "DEPT_MANAGER", departments[2]],
  ["director", "Trần Quốc Anh", "DIRECTOR", departments[0]],
  ["interviewer", "Phạm Minh Tuấn", "INTERVIEWER", departments[2]],
  ["admin", "Quản trị VCS", "ADMIN", departments[0]],
];
for (const [username, name, role, department] of accounts)
  await query(
    "INSERT IGNORE INTO users (username,name,email,password_hash,role,department,data) VALUES (?,?,?,?,?,?,?)",
    [
      username,
      name,
      `${username}@vcs.local`,
      hash,
      role,
      department,
      JSON.stringify({ title: roleLabels[role] }),
    ],
  );
const users = await query<any[]>("SELECT id,username FROM users");
const ids = Object.fromEntries(users.map((u) => [u.username, u.id]));
const existing = await query<any[]>("SELECT id FROM records WHERE module<>'permissions' LIMIT 1");
if (existing.length) {
  console.log("Demo data already exists; preserved.");
  await pool.end();
  process.exit(0);
}
const counts: Record<string, number> = {};
async function add(module: string, data: Data, status: string, owner = ids.hr, day = 5) {
  const id = randomUUID();
  counts[module] = (counts[module] || 0) + 1;
  const code = `${modules.find((m) => m.key === module)!.prefix}-2026-${String(counts[module]).padStart(3, "0")}`;
  await query(
    `INSERT INTO ${recordTable(module)} (id,code,module,data,status,created_by,created_at) VALUES (?,?,?,?,?,?,?)`,
    [
      id,
      code,
      module,
      JSON.stringify(data),
      status,
      owner,
      `2026-10-${String(day).padStart(2, "0")} 09:00:00`,
    ],
  );
  return id;
}
const positions = [
  "Frontend Developer",
  "Backend Developer",
  "Chuyên viên Nhân sự",
  "Chuyên viên Kế toán",
  "Business Analyst",
  "Chuyên viên CSKH",
];
const depts = [
  departments[2],
  departments[2],
  departments[0],
  departments[1],
  departments[3],
  departments[4],
];
const positionIds: string[] = [];
for (let i = 0; i < 6; i++)
  positionIds.push(await add(
    "positions",
    { name: positions[i], department: depts[i], level: "Nhân viên" },
    "Đang sử dụng",
  ));
for (let i = 0; i < 8; i++) {
  const p = {
    name: `Bổ sung ${positions[i % 6]}`,
    position: positions[i % 6],
    department: depts[i % 6],
    quantity: (i % 3) + 1,
    reason: "Bổ sung nhân sự cho các dự án trong quý IV/2026.",
    neededDate: "2026-11-01",
    approvedHeadcount: 12,
    currentHeadcount: 9,
    description:
      "Tham gia triển khai dự án, phối hợp cùng đội ngũ để phát triển sản phẩm VCS.",
    workingHours: "Giờ hành chính",
    education: "Đại học",
    experience: "Từ 2 năm kinh nghiệm",
    english: "Đọc hiểu tài liệu chuyên ngành",
  };
  const status = approvalStates[[3, 1, 1, 0, 3, 2, 4, 1][i]];
  const id = await add("proposals", p, status, ids.manager, (i % 5) + 1);
  if (status === "Được chấp nhận")
    await add(
      "plans",
      {
        ...p,
        proposalId: id,
        name: `Tuyển dụng ${positions[i % 6]} · Q4`,
        owner: "Lê Thị Mỹ Hương",
        salary: 25000000,
        startDate: "2026-10-01",
        endDate: "2026-10-31",
        applicationStart: "2026-10-01",
        applicationEnd: "2026-10-25",
        method: "TopCV, LinkedIn, Website VCS",
      },
      i === 0 ? "Được chấp nhận" : "Chờ phê duyệt",
    );
}
for (let i = 0; i < 6; i++) {
  await add(
    "jobs",
    {
      name: positions[i],
      position: positions[i],
      department: depts[i],
      description:
        "Tham gia phát triển và triển khai các giải pháp công nghệ cho khách hàng. Phối hợp với đội ngũ để nâng cao chất lượng sản phẩm và dịch vụ.",
      requirements:
        "Tốt nghiệp đại học chuyên ngành liên quan. Từ 2 năm kinh nghiệm. Chủ động, có trách nhiệm và khả năng làm việc nhóm.",
      benefits:
        "Thu nhập cạnh tranh, thưởng dự án, bảo hiểm theo quy định. Đào tạo và phát triển chuyên môn trong môi trường cởi mở.",
      salary: i < 2 ? "20 – 35 triệu" : "12 – 22 triệu",
      workingHours: "Thứ 2 – sáng thứ 7, 8:00 – 17:30",
      endDate: "2026-10-31",
    },
    "Đang đăng tuyển",
  );
  await add(
    "jobDescriptions",
    {
      name: `JD · ${positions[i]}`,
      positionId: positionIds[i],
      position: positions[i],
      department: depts[i],
      duties: "Thực hiện công việc chuyên môn và tham gia các dự án được phân công.",
      responsibilities: "Đảm bảo chất lượng và tiến độ công việc.",
      education: "Đại học",
      experience: "2 năm",
      benefits: "Lương cạnh tranh, bảo hiểm, đào tạo",
    },
    "Đang sử dụng",
  );
}
const names = [
  "Nguyễn Minh Anh",
  "Trần Hoàng Nam",
  "Lê Thu Hà",
  "Phạm Quốc Bảo",
  "Đỗ Ngọc Linh",
  "Vũ Đức Huy",
  "Bùi Thanh Tâm",
  "Nguyễn Khánh Vy",
  "Trần Hải Đăng",
  "Lê Phương Thảo",
  "Phan Gia Huy",
  "Đặng Bảo Ngọc",
  "Nguyễn Quang Minh",
  "Hoàng Nhật Linh",
  "Võ Thành Đạt",
  "Trần Kim Ngân",
  "Lê Tuấn Kiệt",
  "Ngô Minh Châu",
  "Phạm Anh Khoa",
  "Đào Thảo My",
  "Vũ Hoàng Long",
  "Trịnh Yến Nhi",
  "Mai Đức Anh",
  "Nguyễn Hà Phương",
];
const candidates: { id: string; data: Data }[] = [];
for (let i = 0; i < names.length; i++) {
  const data = {
    name: names[i],
    position: positions[i % 6],
    department: depts[i % 6],
    phone: `090${String(1234567 + i)}`,
    email: `ungvien${i + 1}@example.com`,
    birthDate: "1998-04-15",
    gender: i % 2 ? "Nam" : "Nữ",
    address: "Hà Nội",
    school: "Đại học Bách khoa Hà Nội",
    specialty: "Chuyên ngành liên quan",
    source: ["TopCV", "LinkedIn", "Website VCS", "Giới thiệu nội bộ"][i % 4],
    fit: [92, 86, 78, 95, 88, 72, 91, 83][i % 8],
    notes: "Hồ sơ minh họa cho phiên bản demo.",
  };
  const status = [
    "Chờ lên lịch phỏng vấn",
    "Lên lịch phỏng vấn",
    "Lên lịch phỏng vấn",
    "Không phù hợp",
  ][i % 4];
  const id = await add("candidates", data, status, ids.hr, (i % 5) + 1);
  candidates.push({ id, data });
}
for (let i = 0; i < 5; i++)
  await add(
    "interviews",
    {
      ...candidates[i].data,
      candidateId: candidates[i].id,
      scheduledAt: `2026-10-0${5 + (i % 3)}T${i % 2 ? "14" : "09"}:00`,
      interviewer: "Phạm Minh Tuấn",
      interviewerEmail: "interviewer@vcs.local",
      round: "Vòng 1",
      format: "Trực tiếp",
      responseDeadline: "2026-10-04T17:00",
    },
    "Chưa gửi thư mời",
  );
for (let i = 0; i < 3; i++) {
  await add(
    "offers",
    {
      ...candidates[i].data,
      candidateId: candidates[i].id,
      hrReview: "Phù hợp với yêu cầu vị trí.",
      interviewerReview: "Có năng lực chuyên môn tốt.",
      contract: "Toàn thời gian cố định",
      probationMonths: 2,
      probationStart: "2026-10-12",
      probationEnd: "2026-12-12",
      salary: 25000000,
      probationSalary: 21250000,
      startDate: "2026-10-12",
      manager: "Nguyễn Minh Đức",
    },
    i === 0 ? "Được chấp nhận" : "Chờ phê duyệt",
  );
  await add(
    "onboarding",
    {
      ...candidates[i].data,
      candidateId: candidates[i].id,
      manager: "Nguyễn Minh Đức",
      startDate: "2026-10-05",
      task0: true,
      task1: i !== 1,
      task2: false,
      task3: false,
      owner0: "Trưởng phòng",
      owner1: "IT",
      owner2: "Mentor",
      owner3: "HR",
      time0: "08:30–09:00 · Phòng họp",
      time1: "09:00–09:30 · Phòng IT",
      time2: "09:30–10:30 · Online",
      time3: "14:00–14:30 · Phòng HCNS",
      progress: i === 1 ? 25 : 50,
    },
    "Đang hội nhập",
  );
  await add(
    "employeeFiles",
    {
      ...candidates[i].data,
      candidateId: candidates[i].id,
      doc0: true,
      doc1: true,
      doc2: false,
      doc3: false,
      progress: 50,
    },
    "Chưa đủ hồ sơ",
  );
}
for (const [i, name] of [
  "Sổ tay nhân viên VCS",
  "Hướng dẫn sử dụng hệ thống",
  "Quy trình hội nhập nhân sự",
].entries())
  await add(
    "documents",
    {
      name,
      type: "Hướng dẫn",
      version: `1.${i}`,
      description: "Tài liệu mẫu. Hãy tải lên phiên bản chính thức trước khi sử dụng.",
    },
    "Đang sử dụng",
  );
const pending = await query<any[]>(
  "SELECT id,module,code FROM records WHERE status='Chờ phê duyệt'",
);
for (const r of pending)
  await query(
    "INSERT INTO notifications (user_id,title,record_id,module) VALUES (?,?,?,?)",
    [
      r.module === "proposals" ? ids.hr : ids.director,
      `${r.code} đang chờ bạn phê duyệt`,
      r.id,
      r.module,
    ],
  );
console.log("Seeded demo accounts and recruitment data. Password: Vcs@2026Demo!");
await pool.end();
