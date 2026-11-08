import type { RecordItem } from "../../../shared/domain";

export function displayRecordStatus(record: RecordItem): string {
  return record.module === "evaluations" && record.data.hrReviewStatus
    ? record.data.hrReviewStatus
    : record.status;
}
