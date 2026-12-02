import type { RecordItem } from "../../../shared/domain";

export function recordDepartments(record: RecordItem, references: RecordItem[]): string[] {
  const departments = record.data.department ? [record.data.department] : [];
  if (record.module === "tests") {
    const positionIds = new Set(record.data.positionIds || []);
    for (const position of references) {
      if (position.module === "positions" && positionIds.has(position.id) && position.data.department)
        departments.push(position.data.department);
    }
  }
  return [...new Set<string>(departments)];
}
