import "../config/load-env.js";
import { randomUUID } from "node:crypto";
import { request } from "@playwright/test";
import { pool } from "../database/mysql.js";

const client = await request.newContext({
  baseURL: "http://127.0.0.1:4000",
  extraHTTPHeaders: { "X-VCS-Request": "1" },
});
async function call(path: string, data?: object) {
  const response = data
    ? await client.post(`/api${path}`, { data })
    : await client.get(`/api${path}`);
  const body = await response.json();
  if (!response.ok()) throw new Error(`${response.status()}: ${JSON.stringify(body)}`);
  return body;
}
try {
  await call("/auth/login", { username: "hr", password: "Vcs@2026Demo!" });
  const items = await call("/records/candidates");
  const email = "onboarding-demo@example.com";
  let candidate = items.find((item: any) => item.data.email === email);
  if (!candidate) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [users]: any = await connection.query("SELECT id FROM users WHERE username='hr'");
      const candidateId = randomUUID();
      const offerId = randomUUID();
      const code = `UV-DEMO-${Date.now()}`;
      const data = {
        name: "Nguyễn Minh Anh (Demo Onboard)",
        email,
        phone: "0900000000",
        birthDate: "1998-05-15",
        gender: "Nữ",
        address: "Hà Nội (dữ liệu demo)",
        department: items[0]?.data.department || "Nhân sự",
        position: items[0]?.data.position || "Nhân viên",
        source: "Khác",
        notes: "Dữ liệu giả lập để thử phiếu thông tin trước onboarding; không gửi email thực tế.",
      };
      await connection.query(
        "INSERT INTO candidates(id,code,module,data,status,created_by) VALUES(?,?,?,?,?,?)",
        [candidateId, code, "candidates", JSON.stringify(data), "Chuẩn bị hội nhập", users[0].id],
      );
      await connection.query(
        "INSERT INTO offers(id,code,module,data,status,created_by) VALUES(?,?,?,?,?,?)",
        [offerId, `OF-DEMO-${Date.now()}`, "offers", JSON.stringify({
          candidateId,
          name: data.name,
          department: data.department,
          position: data.position,
          startDate: "2026-11-16",
          offerSentAt: new Date().toISOString(),
          offerResponse: { answer: "accepted" },
          notes: "Offer giả lập cho ứng viên demo onboarding.",
        }), "Được chấp nhận", users[0].id],
      );
      await connection.commit();
      candidate = (await call("/records/candidates")).find((item: any) => item.id === candidateId);
    } catch (e) {
      await connection.rollback();
      throw e;
    } finally {
      connection.release();
    }
  }
  const dossiers = await call("/records/employeeFiles");
  const dossier = dossiers.find((item: any) => item.data.candidateId === candidate.id)
    || await call("/records/employeeFiles", { data: { candidateId: candidate.id } });
  const link = await call(`/records/employeeFiles/${dossier.id}/questionnaire-link`, { version: dossier.version });
  const preview = await call("/public/employee-questionnaire/preview", { token: new URL(link.url).hash.slice(1) });
  console.log(JSON.stringify({ name: candidate.data.name, code: candidate.code, status: candidate.status, dossier: dossier.code, formUrl: link.url, verified: Boolean(preview.version) }, null, 2));
} finally {
  await client.dispose();
  await pool.end();
}
