import type { RecordItem } from "../../../shared/domain";

export function displayRecordStatus(record: RecordItem): string {
  return record.module === "evaluations" && record.data.hrReviewStatus
    ? record.data.hrReviewStatus
    : record.status;
}

export const upcomingInterviewFilter = "group:invited";

export function matchesRecordStatus(record: RecordItem, status: string): boolean {
  if (status === "all") return true;
  if (record.module === "interviews") {
    if (status === upcomingInterviewFilter)
      return ["Chưa gửi thư mời", "Đã gửi thư mời"].includes(record.status);
    if (status === "Xác nhận tham gia")
      return record.status === status ||
        (record.data.candidateResponse?.answer === "accepted" && record.status !== "Đã hủy");
  }
  return record.status === status || displayRecordStatus(record) === status;
}
