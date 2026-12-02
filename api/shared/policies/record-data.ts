import type { Data, RecordItem } from "../types/index.js";
import { moduleMap } from "../modules/index.js";
import { workingHours, jobStatus } from "./recruitment.js";
import {
  deriveEmployeeDocuments,
  employeeDocumentSummary,
} from "./employee-documents.js";

/** Generic edits may change questionnaire answers, never attachment/review metadata. */
export function mergeEmployeeFileEdit(existing: Data, input: Data): Data {
  const writable = moduleMap.employeeFiles.fields.filter((field) => !field.readOnly);
  const data = {
    ...existing,
    ...Object.fromEntries(
      writable
        .filter((field) => input[field.key] !== undefined)
        .map((field) => [field.key, input[field.key]]),
    ),
  };
  // null survives JSON transport as an explicit clear; omission retains the stored answer.
  for (const field of writable)
    if (field.type === "number" && !field.required && input[field.key] === null)
      delete data[field.key];
  return existing.documentWorkflowVersion === 1 ? deriveEmployeeDocuments(data) : data;
}

/** Only public identity fields are inherited by candidate-linked records. */
export function inheritReference(module: string, input: Data, reference: Data): Data {
  if (["proposals", "jobDescriptions", "jobs"].includes(module))
    return { ...input, position: reference.name, department: reference.department };
  if (module === "plans") {
    const keys = moduleMap.proposals.fields
      .map((field) => field.key)
      .filter((key) => key !== "name");
    const snapshot = Object.fromEntries(
      keys
        .filter((key) => reference[key] !== undefined)
        .map((key) => [key, reference[key]]),
    );
    return {
      ...input,
      ...snapshot,
      position: reference.position,
      department: reference.department,
      proposalName: reference.name,
    };
  }
  return {
    ...input,
    ...Object.fromEntries(
      (module === "offers"
        ? ["name", "position", "email"]
        : ["name", "position", "department", "email"]
      )
        .filter((key) => reference[key] !== undefined)
        .map((key) => [key, reference[key]]),
    ),
  };
}

/** Strip legacy copied CV/PII from linked records without mutating stored data. */
export function projectRecord(record: RecordItem): RecordItem {
  if (["jobs", "jobDescriptions"].includes(record.module))
    record = {
      ...record,
      status: record.module === "jobs" ? jobStatus(record.status, record.data.endDate) : record.status,
      data: { ...record.data, workingHours },
    };
  if (record.module === "employeeFiles")
    record = {
      ...record,
      data: deriveEmployeeDocuments(record.data),
      status: employeeDocumentSummary(record.data).status,
    };
  const module = moduleMap[record.module];
  if (!module) return record;
  if (record.module === "candidates")
    return {
      ...record,
      data: Object.fromEntries(
        Object.entries(record.data).filter(
          ([key]) => !["portalTokenHash", "portalExpiresAt"].includes(key),
        ),
      ),
    };
  const keys = new Set([
    ...module.fields.map((field) => field.key),
    ...module.fields
      .filter((field) => field.type === "multiselect")
      .map((field) => `${field.key}Name`),
    "ownerName",
    "interviewerName",
    "managerName",
    "candidateCode",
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
    "probationExtensions",
    "probationWorkflowVersion",
    "probationReports",
    "probationEvaluationDraft",
    "probationEvaluation",
    "probationHrAssessment",
    "probationHrAssessmentDraft",
    "probationDecision",
    "probationReportSentAt",
    "probationReportExpiresAt",
    "handoverWorkflowVersion",
    "handovers",
    "handoverProgress",
    "handoverEmployeeFileId",
    "documentWorkflowVersion",
    "documentChecklistVersion",
    "submittedCount",
    "employeeDocuments",
    "documentRequestSentAt",
    "documentRequestExpiresAt",
    ...(record.module === "plans"
      ? [
          ...moduleMap.proposals.fields.map((field) => field.key),
          "proposalName",
          "proposalCode",
        ]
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
