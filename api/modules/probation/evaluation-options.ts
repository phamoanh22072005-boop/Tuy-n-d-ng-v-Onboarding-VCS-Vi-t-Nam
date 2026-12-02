import type { RecordItem, User } from "../../shared/domain.js";
import { hasDepartmentEvaluation, isAcceptedOffer } from "../../shared/domain.js";

export function onboardingWithAcceptedOffers(records: RecordItem[], offers: RecordItem[]): RecordItem[] {
  const byCandidate = new Map<string, RecordItem[]>();
  for (const offer of offers) {
    if (!isAcceptedOffer(offer) || !offer.data.candidateId) continue;
    const key = String(offer.data.candidateId);
    byCandidate.set(key, [...(byCandidate.get(key) || []), offer]);
  }
  return records.flatMap(record => {
    const accepted = byCandidate.get(String(record.data.candidateId || "")) || [];
    const linked = record.data.acceptedOfferId
      ? accepted.find(offer => offer.id === record.data.acceptedOfferId)
      : accepted.length === 1 ? accepted[0] : undefined;
    return linked ? [{ ...record, data: { ...record.data, acceptedOfferId: linked.id } }] : [];
  });
}

export function ownsOnboardingEvaluation(record: RecordItem, user: User): boolean {
  const normalize = (value: unknown) => String(value ?? "").trim().toLowerCase();
  const assigned = [record.data.manager, record.data.managerId, record.data.managerEmail, record.data.managerName]
    .map(normalize).filter(Boolean);
  const identities = [user.id, user.username, user.email, user.name].map(normalize).filter(Boolean);
  return String(record.createdBy) === String(user.id) || identities.some(identity => assigned.includes(identity));
}

export function onboardingEvaluationOptions(records: RecordItem[], user: User, scopedRecords = records): RecordItem[] {
  const candidateKey = (record: RecordItem) => record.data.candidateId
    ? `candidate:${record.data.candidateId}` : `plan:${record.id}`;
  const evaluatedCandidates = new Set(records.filter(record => hasDepartmentEvaluation(record.data)).map(candidateKey));
  const seen = new Set<string>();
  return scopedRecords.filter(record => {
    const key = candidateKey(record);
    if (record.status !== "Đang hội nhập" || record.data.probationDecision || evaluatedCandidates.has(key) ||
      !ownsOnboardingEvaluation(record, user) || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
