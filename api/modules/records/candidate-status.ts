import type { PoolConnection } from "mysql2/promise";

import { candidateStatuses } from "../../shared/policies/candidate-workflow.js";
export { candidateStatuses };

/** Keep the candidate funnel status synchronized with workflow mutations. */
export async function setCandidateStatus(
  conn: PoolConnection,
  candidateId: string | undefined,
  status: string,
) {
  if (!candidateId) return;
  await conn.execute(
    "UPDATE candidates SET status=?, version=version+1 WHERE id=? AND module='candidates' AND status NOT IN ('Không phù hợp - Vòng CV','Không phù hợp - Vòng PV','Kết thúc tuyển dụng','Chấm dứt hợp đồng','Nhân viên chính thức')",
    [status, candidateId],
  );
}
