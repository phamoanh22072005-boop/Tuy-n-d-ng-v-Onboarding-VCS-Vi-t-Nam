import type { RecordItem } from "../../../shared/domain";

/** Vietnamese search accepts accents, casing and extra spaces consistently. */
export function normalizeSearch(value: unknown): string {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\u0111\u0110]/g, "d")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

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
