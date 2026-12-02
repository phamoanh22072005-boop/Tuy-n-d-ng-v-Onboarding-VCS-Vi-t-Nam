import { randomUUID } from "node:crypto";
import type { PoolConnection } from "mysql2/promise";
import { deriveHandover, isAcceptedOffer, probationDueDate, type RecordItem } from "../../shared/domain.js";

// Call inside the candidate → offer transaction to avoid duplicate plans.
export async function ensureOfferOnboarding(
  conn: Pick<PoolConnection, "execute">,
  offer: RecordItem,
  candidate: RecordItem,
  actorId: number | null = offer.createdBy,
) {
  if (!isAcceptedOffer(offer) || offer.data.candidateId !== candidate.id || !offer.data.manager) return null;
  const [existing] = await conn.execute<any[]>(
    "SELECT id FROM onboarding WHERE JSON_UNQUOTE(JSON_EXTRACT(data,'$.candidateId'))=? LIMIT 1",
    [candidate.id],
  );
  if (existing.length) return { id: existing[0].id, created: false };
  const identity = String(offer.data.manager).trim();
  const [managers] = await conn.execute<any[]>(
    "SELECT id,name,email FROM users WHERE active=TRUE AND role='DEPT_MANAGER' AND (CAST(id AS CHAR)=? OR username=? OR email=? OR name=?)",
    [identity, identity, identity, identity],
  );
  if (managers.length !== 1) return null;
  const manager = managers[0];
  const startDate = offer.data.probationStart || offer.data.startDate;
  if (!startDate) return null;
  const id = randomUUID();
  const code = `HN-${new Date().getFullYear()}-${id.slice(0, 6).toUpperCase()}`;
  const data = deriveHandover({
    planName: `Hội nhập · ${candidate.data.name || offer.data.name || candidate.code}`,
    candidateId: candidate.id, candidateCode: candidate.code,
    acceptedOfferId: offer.id,
    name: candidate.data.name || offer.data.name,
    email: candidate.data.email || offer.data.email,
    department: offer.data.department || candidate.data.department,
    position: offer.data.position || candidate.data.position,
    manager: String(manager.id), managerName: manager.name, managerEmail: manager.email,
    startDate, probationDueOn: probationDueDate(offer.data),
    handoverWorkflowVersion: 1, handovers: {}, probationWorkflowVersion: 1, probationReports: [],
  });
  await conn.execute(
    "INSERT INTO onboarding(id,code,module,data,status,created_by) VALUES(?,?,'onboarding',?,'Đang hội nhập',?)",
    [id, code, JSON.stringify(data), actorId],
  );
  if (actorId != null) await conn.execute(
    "INSERT INTO audit_logs(record_id,actor_id,action,details) VALUES(?,?,?,?)",
    [id, actorId, "create", JSON.stringify({ source: "accepted_offer", offerId: offer.id })],
  );
  return { id, created: true };
}
