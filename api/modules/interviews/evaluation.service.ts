import type { PoolConnection } from "mysql2/promise";
import { createHash } from "node:crypto";
import { query, toRecord } from "../../database/mysql.js";
import {
  summarizeEvaluations,
  interviewDecisions,
  interviewDecisionPositionCurrent,
  type RecordItem,
} from "../../shared/domain.js";
import { fail } from "../../utils/http-error.js";
export const evaluationFingerprint = (
  summary: ReturnType<typeof summarizeEvaluations>,
  candidate: RecordItem,
) =>
  createHash("sha256")
    .update(
      JSON.stringify({
        position: candidate.data.position,
        positionId: candidate.data.positionId || null,
        evaluations: summary.items.map((item) => [item.id, item.version]),
      }),
    )
    .digest("hex");
export function interviewDecisionCurrent(
  candidate: RecordItem,
  summary: ReturnType<typeof summarizeEvaluations>,
) {
  return (
    summary.count > 0 &&
    interviewDecisionPositionCurrent(candidate.data) &&
    candidate.data.interviewDecision.fingerprint ===
      evaluationFingerprint(summary, candidate)
  );
}
export async function evaluations(candidateId: string, conn?: PoolConnection) {
  const sql =
    "SELECT * FROM records WHERE module='evaluations' AND JSON_UNQUOTE(JSON_EXTRACT(data,'$.candidateId'))=?";
  const rows = conn
    ? (await conn.execute<any[]>(sql, [candidateId]))[0]
    : await query<any[]>(sql, [candidateId]);
  return rows.map(toRecord);
}
export function isOfferEligible(candidate: RecordItem, items: RecordItem[]) {
  const summary = summarizeEvaluations(items);
  const decision = candidate.data.interviewDecision;
  return Boolean(
    summary.count &&
    decision?.result === interviewDecisions[0] &&
    interviewDecisionCurrent(candidate, summary) &&
    ![
      "Không phù hợp",
      "Không phù hợp - Vòng CV",
      "Không phù hợp - Vòng PV",
      "Kết thúc tuyển dụng",
      "Chấm dứt hợp đồng",
      "Nhân viên chính thức",
    ].includes(candidate.status),
  );
}
export async function assertOfferEligible(candidate: RecordItem, conn: PoolConnection) {
  if (!isOfferEligible(candidate, await evaluations(candidate.id, conn)))
    throw fail(
      "Ứng viên cần có kết quả phỏng vấn hoàn thành và kết luận Phù hợp của HR còn hiệu lực trước khi tạo hoặc gửi offer.",
    );
}
