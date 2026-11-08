import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { auth, type AuthRequest } from "../../middleware/auth.js";
import { check } from "../records/record.policy.js";
import { getRecord } from "../records/record.repository.js";
import { projectRecord } from "../../shared/policies/record-data.js";
import { transaction } from "../records/transaction.js";
import { fail } from "../../utils/http-error.js";
import { aiSourceFingerprint } from "../../shared/policies/ai-screening.js";
import { geminiConfigured, geminiSummaryInput, summarizeCv } from "./gemini.service.js";
export const router = Router();
router.get("/ai/gemini/config", auth, (req, res) => {
  check(req as AuthRequest, "candidates", "view");
  res.json({ configured: geminiConfigured() });
});
router.post(
  "/candidates/:id/gemini-summary",
  auth,
  rateLimit({ windowMs: 60000, limit: 3 }),
  async (req, res) => {
    const r = req as AuthRequest;
    if (!["HR", "ADMIN"].includes(r.user.role))
      throw fail("Chỉ HR hoặc Admin được yêu cầu tóm tắt CV.", 403);
    const body = geminiSummaryInput.parse(req.body);
    const record = await getRecord(String(req.params.id));
    if (record.module !== "candidates") throw fail("Không tìm thấy ứng viên.", 404);
    check(r, "candidates", "edit", record);
    if (record.version !== body.version)
      throw fail("Hồ sơ đã thay đổi. Vui lòng tải lại.", 409);
    if (!geminiConfigured())
      throw fail("Chưa bật hoặc cấu hình Gemini. Chưa gửi dữ liệu ra ngoài.", 503);
    let result;
    try {
      result = await summarizeCv(body.evidence);
    } catch {
      throw fail(
        "Gemini lỗi hoặc trả nội dung không hợp lệ. Không lưu kết quả; không tự thử lại để tránh phát sinh phí.",
        502,
      );
    }
    await transaction(async (conn) => {
      const saved = {
        ...result,
        sourceFingerprint: aiSourceFingerprint(record),
        candidateVersion: record.version,
        at: new Date().toISOString(),
        by: r.user.name,
      };
      const [updated] = await conn.execute<any>(
        "UPDATE candidates SET data=JSON_SET(data,'$.geminiSummary',CAST(? AS JSON)),version=version+1 WHERE id=? AND version=?",
        [JSON.stringify(saved), record.id, body.version],
      );
      if (!updated.affectedRows)
        throw fail("Hồ sơ thay đổi trong lúc xử lý. Không lưu kết quả.", 409);
      await conn.execute(
        "INSERT INTO audit_logs(record_id,actor_id,action,details) VALUES(?,?,?,?)",
        [
          record.id,
          r.user.id,
          "gemini_cv_summary",
          JSON.stringify({ model: result.model }),
        ],
      );
    });
    res.json(projectRecord(await getRecord(record.id)));
  },
);
