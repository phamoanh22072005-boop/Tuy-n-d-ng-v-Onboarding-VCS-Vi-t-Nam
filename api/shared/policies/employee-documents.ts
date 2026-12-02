import type { Data } from "../types/index.js";
import {
  documentChecklist,
  legacyDocumentChecklist,
  archivedDocumentChecklist,
} from "../constants/index.js";
export type EmployeeDocumentStatus = "pending" | "approved" | "revision";
export interface EmployeeDocument {
  fileId: string;
  name: string;
  status: EmployeeDocumentStatus;
  submittedAt: string;
  revision: number;
  note?: string;
  reviewedAt?: string;
  reviewedBy?: string;
}
export interface EmployeeDocumentSlot {
  index: number;
  label: string;
  required: boolean;
  document: EmployeeDocument | null;
}
export interface PublicEmployeeDocuments {
  code: string;
  name: string;
  position: string;
  expiresAt: string;
  progress: number;
  submittedCount: number;
  status: string;
  documents: Array<
    Omit<EmployeeDocumentSlot, "document"> & {
      document: Pick<
        EmployeeDocument,
        "name" | "status" | "submittedAt" | "revision" | "note"
      > | null;
    }
  >;
}
export const employeeDocumentLabels: Record<EmployeeDocumentStatus, string> = {
  pending: "Chờ kiểm tra",
  approved: "Đã xác nhận",
  revision: "Yêu cầu bổ sung",
};
export function employeeDocumentSlots(data: Data): EmployeeDocumentSlot[] {
  // Reuse the old indexes; portrait is new. Legacy uploads remain available.
  const indexes = [5, 6, 4, 7, 12, 8];
  const legacyIndexes: Record<number, number> = { 4: 0, 7: 2, 8: 3 };
  return documentChecklist.map((label, position) => ({
    index: indexes[position],
    label,
    required: position !== 5,
    document: data.employeeDocuments?.[indexes[position]] ||
      data.employeeDocuments?.[legacyIndexes[indexes[position]]] || null,
  }));
}
/** Preserve other uploaded files with their original labels, outside the checklist. */
export function legacyEmployeeDocumentSlots(data: Data): EmployeeDocumentSlot[] {
  const active = employeeDocumentSlots(data);
  return [...legacyDocumentChecklist, ...archivedDocumentChecklist]
    .map((label, index) => ({
      index,
      label,
      required: false,
      document: data.employeeDocuments?.[index] || null,
    }))
    .filter((slot) => !active.some(item => item.index === slot.index ||
      (slot.document?.fileId && item.document?.fileId === slot.document.fileId)));
}
export function upgradeEmployeeDocumentChecklist(data: Data): Data {
  return deriveEmployeeDocuments({
    ...data,
    documentWorkflowVersion: 1,
    documentChecklistVersion: 2,
    employeeDocuments: data.employeeDocuments || {},
  });
}
export function employeeDocumentSummary(data: Data) {
  const slots = employeeDocumentSlots(data).filter(slot => slot.required);
  const submitted = slots.filter((slot) => slot.document?.fileId).length;
  return {
    progress: Math.round((submitted / slots.length) * 100),
    status: submitted === slots.length ? "Đã đủ hồ sơ" : "Chưa đủ hồ sơ",
  };
}
/** Completion uses the required uploads; social insurance documents are optional. */
export function deriveEmployeeDocuments(data: Data): Data {
  const summary = employeeDocumentSummary(data);
  return {
    ...data,
    progress: summary.progress,
    submittedCount: employeeDocumentSlots(data).filter((slot) => slot.document?.fileId)
      .length,
    ...Object.fromEntries(
      employeeDocumentSlots(data).map((slot) => [
        `doc${slot.index}`,
        !!slot.document?.fileId,
      ]),
    ),
  };
}
export function publicEmployeeDocuments(
  data: Data,
  code: string,
  status: string,
): PublicEmployeeDocuments {
  return {
    code,
    name: data.name,
    position: data.position,
    expiresAt: data.documentRequestExpiresAt,
    progress: employeeDocumentSummary(data).progress,
    submittedCount: employeeDocumentSlots(data).filter((slot) => slot.document?.fileId)
      .length,
    status,
    documents: employeeDocumentSlots(data).map((slot) => ({
      ...slot,
      document: slot.document
        ? {
            name: slot.document.name,
            status: slot.document.status,
            submittedAt: slot.document.submittedAt,
            revision: slot.document.revision,
            note: slot.document.note,
          }
        : null,
    })),
  };
}
