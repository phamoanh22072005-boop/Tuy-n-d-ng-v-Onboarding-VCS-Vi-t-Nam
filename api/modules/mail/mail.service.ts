import type { PoolConnection } from "mysql2/promise";
import nodemailer from "nodemailer";
import { randomUUID } from "node:crypto";
import { query } from "../../database/mysql.js";
import { interviewTimestamp, location, type RecordItem } from "../../shared/domain.js";

function mailDate(value: string | undefined, withTime = false): string {
  if (!value) return "—";
  const date = new Date(
    interviewTimestamp(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00` : value),
  );
  if (Number.isNaN(date.getTime())) return value;
  const options = { timeZone: "Asia/Ho_Chi_Minh" };
  const day = date.toLocaleDateString("vi-VN", {
    ...options,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
  if (!withTime) return day;
  const time = date.toLocaleTimeString("vi-VN", {
    ...options,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  return `${day}, ${time}`;
}
export function mailTemplate(r: RecordItem, kind: string, responseUrl?: string) {
  const d = r.data;
  if (kind === "interview")
    return {
      subject: "Thư mời phỏng vấn – VCS Việt Nam",
      body: `Kính gửi ${d.name},\n\nCảm ơn bạn đã ứng tuyển vị trí ${d.position} tại VCS Việt Nam. Chúng tôi trân trọng mời bạn tham gia buổi phỏng vấn.\nThời gian: ${mailDate(d.scheduledAt, true)}\nĐịa điểm: ${d.format === "Trực tuyến" ? d.meetingUrl : location}\nVòng phỏng vấn: ${d.round}\nVui lòng phản hồi trước ${d.responseDeadline ? mailDate(d.responseDeadline, true) : "thời gian phỏng vấn"}.\nNgười liên hệ: Lê Thị Mỹ Hương – 088 269 2705\n\nTrân trọng,\nPhụ trách tuyển dụng\nVCS Việt Nam` +
        (responseUrl ? `\n\nPhản hồi lời mời phỏng vấn: ${responseUrl}` : ""),
    };
  if (kind === "offer")
    return {
      subject: `VCS Việt Nam – Thư mời nhận việc vị trí ${d.position}`,
      body:
        `Kính gửi ${d.name},\n\nChúc mừng bạn trúng tuyển vị trí ${d.position}, ${d.department}.\nĐịa điểm: ${location}\nNgày nhận việc: ${mailDate(d.startDate)}, 08:00\nLoại hợp đồng: ${d.contract}\nThử việc: ${d.probationMonths} tháng (${mailDate(d.probationStart)} – ${mailDate(d.probationEnd)})\nLương thử việc Gross: ${Number(d.probationSalary).toLocaleString("vi-VN")} VNĐ/tháng (${Number(d.salary) > 0 ? Math.round((Number(d.probationSalary) / Number(d.salary)) * 10000) / 100 : 0}% lương chính thức)\nLương chính thức Gross: ${Number(d.salary).toLocaleString("vi-VN")} VNĐ/tháng\nPhụ cấp ăn trưa/đi lại: ${d.mealAllowance || 0} VNĐ/tháng\nPhụ cấp điện thoại/thiết bị: ${d.phoneAllowance || 0} VNĐ/tháng\nThưởng/KPI: ${d.bonus || "Theo quy định công ty"}\nBHXH: Theo quy định công ty\nGiờ làm việc: Thứ 2 – sáng thứ 7, 8:00–17:30\nQuản lý trực tiếp: ${d.managerName || d.manager}\nVui lòng xác nhận trước ${mailDate(d.responseDeadline || d.startDate)}. Ngày đầu tiên, hãy chuẩn bị CCCD công chứng, sơ yếu lý lịch, bằng cấp và ảnh 3x4. Bộ phận HR đón bạn tại sảnh.\n\nNgười liên hệ: Lê Thị Mỹ Hương – 088 269 2705\nTrân trọng,\nVCS Việt Nam` +
        (responseUrl ? `\n\nPhản hồi thư mời nhận việc: ${responseUrl}` : ""),
    };
  if (kind === "rejection-after-interview")
    return {
      subject: `Kết quả phỏng vấn vị trí ${d.position} ? VCS Việt Nam`,
      body: `Kính gửi ${d.name},\n\nCảm ơn bạn đã dành thời gian tham gia phỏng vấn vị trí ${d.position}. Chúng tôi đánh giá cao sự cố gắng và nghiêm túc của bạn.\nTuy nhiên, sau khi cân nhắc kỹ lưỡng, bạn chưa hoàn toàn phù hợp với vị trí hiện tại. Chúng tôi hy vọng có cơ hội hợp tác với bạn trong tương lai.\n\nTrân trọng,\nPhụ trách tuyển dụng\nVCS Việt Nam`,
    };
  return {
    subject: `Kết quả ứng tuyển vị trí ${d.position} – VCS Việt Nam`,
    body: `Thân gửi ${d.name},\n\nCảm ơn bạn đã dành sự quan tâm và thời gian ứng tuyển vị trí ${d.position} tại VCS Việt Nam. Sau quá trình xem xét, chúng tôi rất tiếc khi hồ sơ của bạn chưa phù hợp với yêu cầu vị trí hiện tại.\nChúc bạn thành công và hy vọng có cơ hội hợp tác trong tương lai.\n\nTrân trọng,\nPhụ trách tuyển dụng\nVCS Việt Nam`,
  };
}
export async function sendMail(
  r: RecordItem,
  kind: string,
  connection?: PoolConnection,
  responseUrl?: string,
  template?: { subject: string; body: string },
) {
  if (!process.env.SMTP_HOST)
    throw new Error(
      "Chưa cấu hình SMTP. Thư chưa được gửi; bạn có thể xem và sao chép mẫu thư.",
    );
  const execute = connection
    ? async (sql: string, params: any[]) => {
        const [result] = await connection.execute(sql, params);
        return result;
      }
    : query;
  const mail = template || mailTemplate(r, kind, responseUrl);
  const id = randomUUID();
  const cc =
    kind === "interview" && r.data.ccInterviewer ? r.data.interviewerEmail : null;
  await execute(
    "INSERT INTO mail_outbox (id,record_id,recipient,subject,body,cc) VALUES (?,?,?,?,?,?)",
    [id, r.id, r.data.email, mail.subject, mail.body, cc],
  );
  try {
    const transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 20000,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_PORT === "465",
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
        : undefined,
    });
    await transport.sendMail({
      from: process.env.SMTP_FROM,
      to: r.data.email,
      cc: cc || undefined,
      subject: mail.subject,
      text: mail.body,
    });
    await execute("UPDATE mail_outbox SET status='sent',sent_at=NOW() WHERE id=?", [id]);
  } catch (error) {
    await execute("UPDATE mail_outbox SET status='failed',error=? WHERE id=?", [
      (error as Error).message,
      id,
    ]);
    throw new Error("Không gửi được email. Kiểm tra cấu hình SMTP và thử lại.");
  }
  return mail;
}
