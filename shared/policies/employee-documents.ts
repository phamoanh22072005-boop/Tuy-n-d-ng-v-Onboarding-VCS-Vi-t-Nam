import type { Data } from "../types/index.js";
import { documentChecklist } from "../constants/index.js";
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
  document: EmployeeDocument | null;
}
export interface PublicEmployeeDocuments {
  code: string;
  name: string;
  position: string;
  expiresAt: string;
  progress: number;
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
  return documentChecklist.map((label, index) => ({
    index,
    label,
    document: data.employeeDocuments?.[index] || null,
  }));
}
export function employeeDocumentSummary(data: Data) {
  const slots = employeeDocumentSlots(data);
  const approved = slots.filter((slot) => slot.document?.status === "approved").length;
  const status =
    approved === slots.length
      ? "Đã đủ hồ sơ"
      : slots.some((slot) => slot.document?.status === "revision")
        ? "Yêu cầu bổ sung"
        : slots.some((slot) => slot.document?.status === "pending")
          ? "Chờ kiểm tra hồ sơ"
          : "Chưa đủ hồ sơ";
  return { progress: Math.round((approved / slots.length) * 100), status };
}
/** The server is the only source of document approval/checklist state. */
export function deriveEmployeeDocuments(data: Data): Data {
  const summary = employeeDocumentSummary(data);
  return {
    ...data,
    progress: summary.progress,
    ...Object.fromEntries(
      employeeDocumentSlots(data).map((slot) => [
        `doc${slot.index}`,
        slot.document?.status === "approved",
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
