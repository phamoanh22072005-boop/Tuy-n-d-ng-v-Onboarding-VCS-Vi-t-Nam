/** Recruitment workflow agreed in the candidates process diagram. */
export const candidateStatuses = {
  screening: "Chờ sàng lọc",
  waitingInterview: "Chờ lên lịch phỏng vấn",
  readyInterview: "Lên lịch phỏng vấn",
  cvRejected: "Không phù hợp - Vòng CV",
  scheduled: "Đã lên lịch phỏng vấn",
  considering: "Cân nhắc",
  interviewPassed: "Phù hợp",
  interviewFailed: "Không phù hợp - Vòng PV",
  offer: "Đang được đề xuất offer",
  onboardingReady: "Chuẩn bị hội nhập",
  onboarding: "Đang hội nhập",
  extended: "Tiếp tục hội nhập",
  official: "Nhân viên chính thức",
  terminated: "Chấm dứt hợp đồng",
  ended: "Kết thúc tuyển dụng",
} as const;

export const candidateStateLabels = Object.values(candidateStatuses);
const s = candidateStatuses;
export const candidateTransitions: Record<string, readonly string[]> = {
  [s.screening]: [s.waitingInterview, s.readyInterview, s.cvRejected],
  [s.waitingInterview]: [s.readyInterview],
  [s.readyInterview]: [s.scheduled],
  [s.scheduled]: [s.considering, s.interviewPassed, s.interviewFailed, s.ended],
  [s.considering]: [s.interviewPassed],
  [s.interviewPassed]: [s.offer],
  [s.offer]: [s.onboardingReady, s.ended],
  [s.onboardingReady]: [s.onboarding],
  [s.onboarding]: [s.extended, s.official, s.terminated, s.ended],
  [s.extended]: [s.official],
  [s.cvRejected]: [],
  [s.interviewFailed]: [],
  [s.ended]: [],
  [s.terminated]: [],
  [s.official]: [],
};

/** Kept for old records and imports; new mutations always use diagram labels. */
export const legacyCandidateStatuses: Record<string, string> = {
  "Không phù hợp": s.cvRejected,
  "Chưa phù hợp": s.interviewFailed,
  "Không đạt yêu cầu phỏng vấn": s.interviewFailed,
  "Đạt yêu cầu phỏng vấn": s.interviewPassed,
  "Lên lịch phỏng vấn bổ sung": s.considering,
  "Từ chối phỏng vấn": s.ended,
};

export function normalizeCandidateStatus(status: string): string {
  return legacyCandidateStatuses[status] || status;
}

export function candidateStatusOptions(status: string): string[] {
  return [status, ...(candidateTransitions[normalizeCandidateStatus(status)] || [])];
}

export function assertCandidateTransition(from: string, to: string): void {
  if (from === to) return;
  const current = normalizeCandidateStatus(from);
  if (!(candidateTransitions[current] || []).includes(to))
    throw new Error(
      `Không thể chuyển từ "${from}" sang "${to}" theo quy trình tuyển dụng.`,
    );
}
