import "../config/load-env.js";
import nodemailer from "nodemailer";

const recipient = process.env.SMTP_USER;
if (!recipient || !process.env.SMTP_HOST || !process.env.SMTP_PASSWORD) {
  throw new Error("Missing SMTP settings in api/.env");
}
const transport = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT || 587),
  secure: process.env.SMTP_PORT === "465",
  auth: { user: recipient, pass: process.env.SMTP_PASSWORD },
  connectionTimeout: 15000,
  greetingTimeout: 15000,
  socketTimeout: 30000,
});
try {
  await transport.verify();
  console.log("Gmail SMTP connection and authentication: OK");
  const result = await transport.sendMail({
    from: process.env.SMTP_FROM,
    to: recipient,
    subject: "[VCS Talent] Ki\u1ec3m tra t\u00edch h\u1ee3p g\u1eedi email",
    text: "Email ki\u1ec3m tra c\u1ea5u h\u00ecnh Gmail SMTP cho d\u1ef1 \u00e1n VCS Talent.\n\nN\u1ebfu b\u1ea1n nh\u1eadn \u0111\u01b0\u1ee3c email n\u00e0y, h\u1ec7 th\u1ed1ng \u0111\u00e3 k\u1ebft n\u1ed1i v\u00e0 g\u1eedi th\u01b0 qua Gmail th\u00e0nh c\u00f4ng.\n\n\u0110\u00e2y ch\u1ec9 l\u00e0 email test, kh\u00f4ng ph\u1ea3i th\u01b0 m\u1eddi ph\u1ecfng v\u1ea5n hay th\u01b0 m\u1eddi nh\u1eadn vi\u1ec7c.",
  });
  console.log(JSON.stringify({ accepted: result.accepted, rejected: result.rejected, messageId: result.messageId, response: result.response }));
} catch (error) {
  const err = error as { code?: string; responseCode?: number; command?: string };
  console.error(JSON.stringify({ error: "SMTP test failed", code: err.code, responseCode: err.responseCode, command: err.command }));
  process.exitCode = 1;
} finally {
  transport.close();
}
