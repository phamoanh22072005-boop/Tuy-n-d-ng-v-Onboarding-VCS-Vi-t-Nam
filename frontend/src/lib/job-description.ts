import type { RecordItem } from "../shared/domain";

/** Only the current, active JD for the selected position can populate a job. */
export function activeDescriptionForPosition(rows: RecordItem[], positionId?: string) {
  if (!positionId) return undefined;
  return rows.find(
    (row) => row.data.positionId === positionId && row.status === "Đang sử dụng",
  );
}
