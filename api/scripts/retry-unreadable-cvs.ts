import "../config/load-env.js";
import { pool, toRecord } from "../database/mysql.js";

// Explicit one-off recovery; never overwrite an existing manual/automatic AI review.
try {
  const [rows] = await pool.execute<any[]>(
    "SELECT * FROM records WHERE module='candidates' AND created_by IS NULL AND JSON_UNQUOTE(JSON_EXTRACT(data,'$.applicationChannel'))='public_web' AND JSON_UNQUOTE(JSON_EXTRACT(data,'$.automaticAiReview.status'))='failed' AND JSON_EXTRACT(data,'$.automaticAiReview.attempts') IS NULL AND JSON_UNQUOTE(JSON_EXTRACT(data,'$.automaticAiReview.reason')) IN ('unsupported_cv_format','review_failed','cv_ocr_failed') AND JSON_EXTRACT(data,'$.aiReview') IS NULL",
  );
  for (const row of rows) {
    const candidate = toRecord(row);
    const [update] = await pool.execute<any>(
      "UPDATE candidates SET data=JSON_SET(data,'$.automaticAiReview',CAST(? AS JSON)),version=version+1 WHERE id=? AND version=?",
      [JSON.stringify({ status: "pending" }), candidate.id, candidate.version],
    );
    if (!update.affectedRows) continue;
    console.log(JSON.stringify({ code: candidate.code, status: "queued" }));
  }
} finally {
  await pool.end();
}
