import { sendMail } from "./mail.service.js";
import type { RecordItem } from "../../shared/domain.js";
export function applicationReceiptTemplate(record: Pick<RecordItem, "code" | "data">) {
  return {
    subject: `VCS Việt Nam – Xác nhận đã nhận hồ sơ ứng tuyển ${record.data.position}`,
    body: `Kính gửi ${record.data.name},\n\nVCS Việt Nam đã nhận được hồ sơ và CV ứng tuyển vị trí ${record.data.position}.\nMã hồ sơ: ${record.code}\n\nEmail này chỉ xác nhận đã nhận hồ sơ, không phải thông báo trúng tuyển. Bộ phận nhân sự sẽ xem xét và liên hệ qua email bạn đã cung cấp khi có bước tiếp theo.\n\nCảm ơn bạn đã quan tâm đến VCS Việt Nam.\nTrân trọng,\nBộ phận tuyển dụng – VCS Việt Nam`,
  };
}
export async function sendApplicationReceipt(
  record: RecordItem,
): Promise<"sent" | "failed" | "not_configured"> {
  if (!process.env.SMTP_HOST) return "not_configured";
  try {
    await sendMail(
      record,
      "application-receipt",
      undefined,
      undefined,
      applicationReceiptTemplate(record),
    );
    return "sent";
  } catch {
    return "failed";
  }
}
