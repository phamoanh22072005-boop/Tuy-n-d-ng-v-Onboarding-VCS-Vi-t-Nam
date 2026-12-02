import type { RecordItem } from "../../../shared/domain";
import { normalizeSearch } from "../../../lib/search";
export { normalizeSearch } from "../../../lib/search";

export function matchesRecordSearch(record: RecordItem, query: string): boolean {
  const tokens = normalizeSearch(query).split(" ").filter(Boolean);
  const fields =
    record.module === "candidates"
      ? ["name", "phone", "email", "position", "department", "source"].map(
          (key) => record.data[key],
        )
      : Object.values(record.data).filter((value) => typeof value !== "object");
  const searchable = normalizeSearch([record.code, ...fields].join(" "));
  return tokens.every((token) => searchable.includes(token));
}
