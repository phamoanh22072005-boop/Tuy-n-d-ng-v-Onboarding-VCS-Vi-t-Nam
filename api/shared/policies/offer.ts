import type { Data, RecordItem } from "../types/index.js";
export type OfferAnswer = "accepted" | "declined";
export interface OfferResponse {
  answer: OfferAnswer;
  note: string;
  at: string;
}
export type OfferResponseState =
  | "Chưa gửi thư"
  | "Chờ phản hồi"
  | "Đồng ý nhận việc"
  | "Từ chối nhận việc"
  | "Hết hạn phản hồi";
/** A date deadline ends at 23:59:59 in Vietnam, never after the start date at 08:00. */
export function offerReplyDeadline(data: Data): number {
  const validDate = (value: unknown): value is string => {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const timestamp = Date.parse(`${value}T00:00:00Z`);
    return (
      Number.isFinite(timestamp) &&
      new Date(timestamp).toISOString().slice(0, 10) === value
    );
  };
  if (!validDate(data.responseDeadline) || !validDate(data.startDate)) return NaN;
  return Math.min(
    Date.parse(`${data.responseDeadline}T23:59:59+07:00`),
    Date.parse(`${data.startDate}T08:00:00+07:00`),
  );
}
export function offerResponseState(data: Data, now = Date.now()): OfferResponseState {
  if (data.offerResponse?.answer === "accepted") return "Đồng ý nhận việc";
  if (data.offerResponse?.answer === "declined") return "Từ chối nhận việc";
  if (!data.offerSentAt) return "Chưa gửi thư";
  const expiry = Date.parse(data.offerResponseExpiresAt || "");
  return !Number.isFinite(expiry) || expiry <= now ? "Hết hạn phản hồi" : "Chờ phản hồi";
}
export function isAcceptedOffer(record: RecordItem): boolean {
  return (
    record.module === "offers" &&
    record.status === "Được chấp nhận" &&
    (!!record.data.offerSentAt || record.data.offerResponse?.source === "hr") &&
    record.data.offerResponse?.answer === "accepted"
  );
}
export interface PublicOffer {
  code: string;
  name: string;
  position: string;
  department: string;
  contract: string;
  probationMonths: number;
  probationStart: string;
  probationEnd: string;
  probationSalary: number;
  salary: number;
  mealAllowance: number;
  phoneAllowance: number;
  bonus: string;
  startDate: string;
  manager: string;
  responseExpiresAt: string;
}
export function publicOffer(record: RecordItem): PublicOffer {
  const d = record.data;
  return {
    code: record.code,
    name: d.name,
    position: d.position,
    department: d.department,
    contract: d.contract,
    probationMonths: d.probationMonths,
    probationStart: d.probationStart,
    probationEnd: d.probationEnd,
    probationSalary: d.probationSalary,
    salary: d.salary,
    mealAllowance: d.mealAllowance || 0,
    phoneAllowance: d.phoneAllowance || 0,
    bonus: d.bonus || "Theo quy định công ty",
    startDate: d.startDate,
    manager: d.manager,
    responseExpiresAt: d.offerResponseExpiresAt,
  };
}
