import { query, parseJson } from "../../database/mysql.js";
import { allowed, inScope, type AuthRequest } from "../../middleware/auth.js";
import { moduleMap, type Data, inheritReference, roleLabels } from "../../shared/domain.js";
import { getRecord } from "./record.repository.js";
import { fail } from "../../utils/http-error.js";
import { workingHours } from "../../shared/policies/recruitment.js";

export async function validateRefs(
  req: AuthRequest,
  module: string,
  data: Data,
  existing?: Data,
) {
  let assignedEvaluationInterview = false;
  for (const field of moduleMap[module].fields.filter((f) => f.readOnly))
    delete data[field.key];
  const explicitFiles = { cvFile: data.cvFile, fileId: data.fileId };
  for (const field of moduleMap[module].fields.filter((f) => f.ref)) {
    if (!data[field.key]) continue;
    if (field.type === "multiselect") {
      const names: string[] = [];
      for (const id of data[field.key]) {
        const ref = await getRecord(id);
        if (ref.module !== field.ref) throw fail("Tham chiếu dữ liệu không hợp lệ.");
        if (!allowed(req, ref.module, "view") || !inScope(req, ref))
          throw fail("Không có quyền sử dụng dữ liệu tham chiếu.", 403);
        // Retain an existing association when a position is subsequently retired.
        if (
          field.ref === "positions" &&
          ref.status !== "Đang sử dụng" &&
          !existing?.[field.key]?.includes(id)
        )
          throw fail("Vị trí đã ngừng sử dụng.");
        names.push(ref.data.name || ref.code);
      }
      data[`${field.key}Name`] = names.join(" · ");
      continue;
    }
    const ref = await getRecord(data[field.key]);
    if (ref.module !== field.ref) throw fail("Tham chiếu dữ liệu không hợp lệ.");
    if (field.ref === "positions" && ref.status !== "Đang sử dụng")
      throw fail("Vị trí đã ngừng sử dụng.");
    if (!(module === "proposals" && field.ref === "positions") && !inScope(req, ref))
      throw fail("Không có quyền sử dụng dữ liệu tham chiếu.", 403);
    if (
      module === "plans" &&
      field.ref === "proposals" &&
      ref.status !== "Được chấp nhận"
    )
      throw fail("Chỉ tạo kế hoạch từ đề xuất đã được chấp nhận.");
    if (
      module === "interviews" &&
      field.ref === "candidates" &&
      existing?.[field.key] !== data[field.key] &&
      ref.status !== "Lên lịch phỏng vấn"
    )
      throw fail("Ứng viên phải ở trạng thái Lên lịch phỏng vấn.");
    if (module === "evaluations" && field.ref === "interviews") {
      if (ref.status !== "Đã hoàn thành" || ref.data.candidateId !== data.candidateId)
        throw fail(
          "Phiếu đánh giá phải gắn đúng ứng viên và lịch phỏng vấn đã hoàn thành.",
        );
      if (
        ["INTERVIEWER", "DEPT_MANAGER"].includes(req.user.role) &&
        String(ref.data.interviewer) !== String(req.user.id) &&
        ref.data.interviewerEmail !== req.user.email
      )
        throw fail("Bạn không được phân công cho lịch này.", 403);
      assignedEvaluationInterview = req.user.role === "DEPT_MANAGER";
      data.round = ref.data.round;
      data.scheduledAt = ref.data.scheduledAt;
      data.format = ref.data.format;
      const interviewers = await query<any[]>(
        "SELECT name,data,role FROM users WHERE CAST(id AS CHAR)=? OR email=? ORDER BY (CAST(id AS CHAR)=?) DESC LIMIT 1",
        [String(ref.data.interviewer || ""), ref.data.interviewerEmail || "", String(ref.data.interviewer || "")],
      );
      data.interviewerTitle = interviewers.length
        ? parseJson(interviewers[0].data)?.title || roleLabels[interviewers[0].role as keyof typeof roleLabels] || ""
        : "";
      if (["HR", "ADMIN"].includes(req.user.role))
        data.interviewer =
          interviewers[0]?.name || ref.data.interviewerName || ref.data.interviewer;
    }
    if (field.ref === "candidates") data.candidateCode = ref.code;
    if (["jobDescriptions", "candidates"].includes(module) && field.ref === "plans") {
      if (ref.status !== "Được chấp nhận") throw fail("Kế hoạch chưa được duyệt.");
      if (
        module === "jobDescriptions" &&
        ref.data.positionId &&
        ref.data.positionId !== data.positionId
      )
        throw fail("Kế hoạch không cùng vị trí.");
      if (module === "candidates") {
        data.position = ref.data.position;
        data.department = ref.data.department;
      } else data.workingHours = ref.data.workingHours || data.workingHours;
      continue;
    }
    if (module === "jobs" && field.ref === "plans") {
      if (ref.status !== "Được chấp nhận") throw fail("Kế hoạch chưa được phê duyệt.");
      if (ref.data.positionId && ref.data.positionId !== data.positionId)
        throw fail("Kế hoạch không cùng vị trí tuyển dụng.");
      continue;
    }
    if (module === "jobs" && field.ref === "jobDescriptions") {
      if (ref.status !== "Đang sử dụng" || ref.data.positionId !== data.positionId)
        throw fail("JD/JS không cùng vị trí hoặc đã ngừng sử dụng.");
      continue;
    }
    data =
      field.ref === "interviews" && module === "evaluations"
        ? data
        : inheritReference(module, data, ref.data);
    if (module === "plans" && field.ref === "proposals") data.proposalCode = ref.code;
  }
  const userField =
    module === "plans"
      ? "owner"
      : module === "interviews"
        ? "interviewer"
        : module === "offers"
          ? "manager"
          : "";
  if (userField) {
    const rows = await query<any[]>(
      "SELECT id,name,email,role,department,data FROM users WHERE active=TRUE AND id=?",
      [data[userField]],
    );
    const chosen = rows[0];
    if (
      !chosen ||
      (module === "plans"
        ? chosen.department !== "Phòng Tổ chức hành chính"
        : chosen.role !== "DEPT_MANAGER" &&
          parseJson(chosen.data).title !== "Trưởng phòng")
    )
      throw fail("Người được chọn không phù hợp hoặc tài khoản đã bị khóa.");
    data[`${userField}Name`] = chosen.name;
    if (module === "interviews") data.interviewerEmail = chosen.email;
  }
  if (module === "offers") {
    const candidate = await getRecord(data.candidateId);
    data.hrReview = candidate.data.interviewDecision?.notes || "";
    const rows = await query<any[]>(
      "SELECT * FROM records WHERE module='evaluations' AND status='Đã hoàn thành' AND JSON_UNQUOTE(JSON_EXTRACT(data,'$.candidateId'))=? ORDER BY code",
      [data.candidateId],
    );
    data.interviewerReview = rows
      .map((row) => {
        const d = parseJson(row.data);
        return `${d.interviewer}: ${d.notes} (${d.result})`;
      })
      .join("\n");
  }
  if (req.user.role === "DEPT_MANAGER" && data.department !== req.user.department && !assignedEvaluationInterview)
    throw fail("Chỉ được tạo dữ liệu trong phòng ban của bạn.", 403);
  for (const key of ["cvFile", "fileId"])
    if (
      explicitFiles[key as keyof typeof explicitFiles] &&
      data[key] !== existing?.[key]
    ) {
      const rows = await query<any[]>("SELECT * FROM files WHERE id=?", [data[key]]);
      if (
        !rows.length ||
        (rows[0].uploaded_by !== req.user.id && req.user.role !== "ADMIN")
      )
        throw fail("File không hợp lệ hoặc không thuộc tài khoản của bạn.");
    }
  if (["INTERVIEWER", "DEPT_MANAGER"].includes(req.user.role) && module === "evaluations")
    data.interviewer = req.user.name;
  return derive(module, data);
}

export function derive(module: string, data: Data) {
  if (["jobs", "jobDescriptions"].includes(module)) data.workingHours = workingHours;
  if (module === "evaluations")
    data.totalScore = Array.from({ length: 15 }, (_, i) =>
      Number(data[`score${i}`] || 0),
    ).reduce((a, b) => a + b, 0);
  if (["onboarding", "employeeFiles"].includes(module)) {
    const prefix = module === "onboarding" ? "task" : "doc";
    data.progress = Array.from({ length: 4 }, (_, i) =>
      data[`${prefix}${i}`] ? 25 : 0,
    ).reduce<number>((a, b) => a + b, 0);
  }
  return data;
}

export function defaultStatus(module: string) {
  return moduleMap[module].states?.[0] || "Bản nháp";
}

export { markDuplicates } from "../../shared/policies/record-data.js";
