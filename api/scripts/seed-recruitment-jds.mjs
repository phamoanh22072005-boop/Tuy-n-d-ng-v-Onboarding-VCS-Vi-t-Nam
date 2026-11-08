import { config } from "dotenv";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import mysql from "mysql2/promise";
config({ path: fileURLToPath(new URL("../.env", import.meta.url)), quiet: true });
if (process.env.NODE_ENV === "production") throw new Error("Demo data is disabled in production");
const connection = await mysql.createConnection({
  host: process.env.DB_HOST || "127.0.0.1", port: Number(process.env.DB_PORT || 3307),
  user: process.env.DB_USER || "vcs", password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || "vcs_talent",
});
try {
  await connection.beginTransaction();
  const [positionsRows] = await connection.execute("SELECT * FROM positions FOR UPDATE");
  const [jdRows] = await connection.execute("SELECT * FROM job_descriptions FOR UPDATE");
  const rows = [...positionsRows, ...jdRows];
  const records = rows.map(row => ({ ...row, data: typeof row.data === "string" ? JSON.parse(row.data) : row.data }));
  const [users] = await connection.execute("SELECT id FROM users WHERE role IN ('HR','ADMIN') ORDER BY id LIMIT 1");
  if (!users.length) throw new Error("No HR/admin user available");
  let created = 0, enriched = 0;
  for (const position of records.filter(row => row.module === "positions" && row.status === "Đang sử dụng")) {
    const active = records.filter(row => row.module === "jobDescriptions" && row.status === "Đang sử dụng" && row.data.positionId === position.id);
    if (active.length > 1) throw new Error(`Multiple active JDs for ${position.code}; refusing to guess`);
    const jd = active[0];
    const duties = position.data.name.includes("CSKH")
      ? "Tiếp nhận và giải đáp yêu cầu của khách hàng qua điện thoại, email và hệ thống hỗ trợ.\nTheo dõi tiến độ xử lý, phối hợp với đội kỹ thuật và cập nhật kết quả cho khách hàng.\nTổng hợp phản hồi, lập báo cáo chất lượng dịch vụ hằng tuần."
      : `Thực hiện công việc chuyên môn của vị trí ${position.data.name}.\nPhối hợp với các bộ phận liên quan triển khai kế hoạch và dự án được giao.\nBáo cáo tiến độ, đề xuất cải tiến quy trình và chất lượng công việc.`;
    const sample = {
      name: `JD · ${position.data.name}`, positionId: position.id, position: position.data.name,
      department: position.data.department, duties,
      responsibilities: "Đảm bảo tiến độ, chất lượng công việc và bảo mật thông tin khách hàng.\nTuân thủ quy trình nội bộ và báo cáo kịp thời các vấn đề phát sinh.",
      authority: "Đề xuất giải pháp cải tiến; báo cáo trực tiếp cho trưởng bộ phận.",
      education: "Cao đẳng/Đại học chuyên ngành phù hợp", specialty: "Chuyên môn phù hợp với vị trí tuyển dụng",
      experience: "Từ 1–2 năm kinh nghiệm ở vị trí tương đương", english: "Đọc hiểu tài liệu và giao tiếp cơ bản",
      computer: "Thành thạo Word, Excel và các phần mềm phục vụ công việc", otherRequirements: "Chủ động, có trách nhiệm, giao tiếp tốt và có khả năng làm việc nhóm",
      benefits: "Lương thỏa thuận theo năng lực; thưởng hiệu quả công việc.\nBHXH, BHYT, BHTN theo quy định; 12 ngày phép/năm.",
      treatment: "Đào tạo chuyên môn, xét tăng lương định kỳ, du lịch và hoạt động gắn kết đội ngũ.",
      workingHours: "Thứ Hai–Thứ Sáu, 08:00–17:30; nghỉ trưa 12:00–13:30",
    };
    if (jd) {
      const data = { ...jd.data };
      for (const [key, value] of Object.entries(sample)) if (!data[key]) data[key] = value;
      if (JSON.stringify(data) === JSON.stringify(jd.data)) continue;
      await connection.execute("UPDATE job_descriptions SET data=?,version=version+1,updated_at=CURRENT_TIMESTAMP WHERE id=?", [JSON.stringify(data), jd.id]);
      enriched++;
      console.log(`Filled missing demo fields: ${jd.code}`);
    } else {
      const id = randomUUID();
      const code = `JD-DEMO-${id.slice(0,8).toUpperCase()}`;
      await connection.execute("INSERT INTO job_descriptions (id,code,module,data,status,created_by) VALUES (?,?,?,?,?,?)", [id, code, "jobDescriptions", JSON.stringify({...sample, demoData: true}), "Đang sử dụng", users[0].id]);
      created++;
      console.log(`Created ${code} for ${position.code}`);
    }
  }
  await connection.commit();
  console.log(JSON.stringify({ created, enriched }));
} catch (error) {
  await connection.rollback();
  throw error;
} finally { await connection.end(); }
