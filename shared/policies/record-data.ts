import type { Data, RecordItem } from "../types/index.js";
import { moduleMap } from "../modules/index.js";

/** Only public identity fields are inherited by candidate-linked records. */
export function inheritReference(module: string, input: Data, reference: Data): Data {
  if (module === "plans") {
    const keys = moduleMap.proposals.fields
      .map((field) => field.key)
      .filter((key) => key !== "name");
    const snapshot = Object.fromEntries(
      keys
        .filter((key) => reference[key] !== undefined)
        .map((key) => [key, reference[key]]),
    );
    return { ...input, ...snapshot, proposalName: reference.name };
  }
  return {
    ...input,
    ...Object.fromEntries(
      ["name", "position", "department", "email"]
        .filter((key) => reference[key] !== undefined)
        .map((key) => [key, reference[key]]),
    ),
  };
}

/** Strip legacy copied CV/PII from linked records without mutating stored data. */
export function projectRecord(record: RecordItem): RecordItem {
  const module = moduleMap[record.module];
  if (!module || record.module === "candidates") return record;
  const keys = new Set([
    ...module.fields.map((field) => field.key),
    "name",
    "position",
    "department",
    "email",
    "approvedBy",
    "approvedAt",
    "approvalReason",
    "progress",
    "totalScore",
    "candidateResponse",
    "offerSentAt",
    "offerResponse",
    "offerResponseExpiresAt",
    "acceptedOfferId",
    "probationDueOn",
    "probationWorkflowVersion",
    "probationReports",
    "probationEvaluation",
    "probationDecision",
    "probationReportSentAt",
    "probationReportExpiresAt",
    "handoverWorkflowVersion",
    "handovers",
    "handoverProgress",
    "handoverEmployeeFileId",
    "documentWorkflowVersion",
    "employeeDocuments",
    "documentRequestSentAt",
    "documentRequestExpiresAt",
    ...(record.module === "plans"
      ? [...moduleMap.proposals.fields.map((field) => field.key), "proposalName"]
      : []),
  ]);
  return {
    ...record,
    data: Object.fromEntries(
      Object.entries(record.data).filter(([key]) => keys.has(key)),
    ),
  };
}

export function markDuplicates(records: RecordItem[]): RecordItem[] {
  const key = (r: RecordItem) =>
    [r.data.name, r.data.phone, r.data.email, r.data.position]
      .map((value, i) => {
        const text = String(value ?? "")
          .normalize("NFC")
          .trim()
          .toLocaleLowerCase("vi-VN");
        if (i === 1) return text.replace(/[\s().-]/g, "").replace(/^\+84/, "0");
        return text.replace(/\s+/g, " ");
      })
      .join("|");
  const counts = new Map<string, number>();
  records.forEach((r) => counts.set(key(r), (counts.get(key(r)) ?? 0) + 1));
  return records.map((r) => ({
    ...r,
    duplicate: (counts.get(key(r)) ?? 0) > 1,
  }));
}
