import type { Request, Response } from "express";
import { projectRecord } from "../../shared/policies/record-data.js";
import { parseJson, query, toRecord } from "../../database/mysql.js";
import { inScope, type AuthRequest } from "../../middleware/auth.js";
import { fail } from "../../utils/http-error.js";
import { closeExpiredJobs } from "../public/job-expiry.service.js";
import {
  createRecordService,
  deleteRecordService,
  transitionRecordService,
  updateRecordService,
} from "./record.mutation.service.js";
import { check } from "./record.policy.js";
import { getRecord } from "./record.repository.js";
import { markDuplicates } from "./record.service.js";
import { isOfferEligible, interviewDecisionCurrent } from "../interviews/evaluation.service.js";
import { summarizeEvaluations, roleLabels } from "../../shared/domain.js";
import { onboardingEvaluationOptions, onboardingWithAcceptedOffers, ownsOnboardingEvaluation } from "../probation/evaluation-options.js";

export async function listRecords(req: Request, res: Response) {
  const r = req as AuthRequest;
  const module = String(req.params.module);
  check(r, module, "view");
  if (module === "jobs") await closeExpiredJobs();
  if (module === "users") {
    const rows = await query<any[]>(
      "SELECT id,username,name,email,role,department,data,active,created_at FROM users",
    );
    return res.json(
      rows.map((u) => ({
        id: String(u.id),
        code: `TK-${u.id}`,
        module: "users",
        data: {
          ...parseJson(u.data),
          username: u.username,
          name: u.name,
          email: u.email,
          role: u.role,
          department: u.department,
        },
        status: u.active ? "Hoạt động" : "Khóa",
        createdBy: u.id,
        createdAt: u.created_at,
        version: 1,
      })),
    );
  }
  const rows = await query<any[]>(
    "SELECT * FROM records WHERE module=? ORDER BY created_at DESC,code DESC",
    [module],
  );
  const allRecords = rows.map(toRecord);
  let scopedRecords = allRecords.filter(record => inScope(r, record));
  if (module === "onboarding" && ["evaluations", "evaluation-options"].includes(String(req.query.view))) {
    const offers = (await query<any[]>("SELECT * FROM records WHERE module='offers'")).map(toRecord);
    scopedRecords = onboardingWithAcceptedOffers(scopedRecords, offers);
  }
  let records = scopedRecords.map(projectRecord);
  if (module === "candidates") records = markDuplicates(records);
  if (module === "onboarding" && req.query.view === "evaluations") {
    records = scopedRecords.filter(record => {
      if (r.user.role === "HR")
        return !!(record.data.probationEvaluation || record.data.probationDecision);
      return ownsOnboardingEvaluation(record, r.user) ||
        (r.user.role === "ADMIN" && !!(record.data.probationEvaluation || record.data.probationHrAssessmentDraft));
    }).map(projectRecord);
  }
  if (module === "onboarding" && req.query.view === "evaluation-options") {
    check(r, module, "edit");
    if (!["DEPT_MANAGER", "ADMIN"].includes(r.user.role))
      throw fail("Bạn không có quyền thêm phiếu đánh giá Trưởng phòng.", 403);
    records = onboardingEvaluationOptions(allRecords, r.user, scopedRecords).map(projectRecord);
  }
  if (module === "evaluations" && records.length) {
    const candidates = (await query<any[]>("SELECT * FROM records WHERE module='candidates'")).map(toRecord);
    const candidateMap = new Map(candidates.map(candidate => [candidate.id, candidate]));
    const allEvaluations = rows.map(toRecord);
    records = records.map(record => {
      const candidate = candidateMap.get(record.data.candidateId);
      const summary = summarizeEvaluations(allEvaluations.filter(item => item.data.candidateId === record.data.candidateId));
      const decision = candidate?.data.interviewDecision;
      const hrReviewStatus = record.status === "Đã hoàn thành" && candidate && decision && interviewDecisionCurrent(candidate, summary)
        ? decision.result === "Phù hợp – Đề xuất tuyển dụng" ? "Phù hợp"
          : decision.result === "Cân nhắc – Đánh giá thêm" ? "Cân nhắc" : "Chưa phù hợp"
        : "";
      const hrReviewDecision = decision ? {
        result: decision.result,
        notes: decision.notes,
        by: decision.by,
        at: decision.at,
        current: !!candidate && interviewDecisionCurrent(candidate, summary),
      } : null;
      return { ...record, data: { ...record.data, hrReviewStatus, hrReviewDecision } };
    });
  }
  if (module === "employeeFiles" && records.length) {
    const candidates = await query<any[]>(
      "SELECT id,code FROM records WHERE module='candidates'",
    );
    const codes = new Map(candidates.map((candidate) => [candidate.id, candidate.code]));
    records = records.map((record) => ({
      ...record,
      data: {
        ...record.data,
        candidateCode: codes.get(record.data.candidateId) || record.data.candidateCode,
      },
    }));
  }
  res.json(records);
}

export async function getRecordHistory(req: Request, res: Response) {
  const r = req as AuthRequest;
  const record = await getRecord(String(req.params.id));
  if (record.module !== req.params.module) throw fail("Không tìm thấy.", 404);
  check(r, record.module, "view", record);
  const history = await query<any[]>(
    "SELECT a.*,u.name actor FROM audit_logs a JOIN users u ON u.id=a.actor_id WHERE record_id=? ORDER BY a.id DESC",
    [record.id],
  );
  res.json(history.map((x) => ({ ...x, details: parseJson(x.details) })));
}

export async function createRecord(req: Request, res: Response) {
  const result = await createRecordService(req as AuthRequest);
  res.status(201).json(result);
}

export async function updateRecord(req: Request, res: Response) {
  const result = await updateRecordService(req as AuthRequest);
  res.json(result);
}

export async function deleteRecord(req: Request, res: Response) {
  const result = await deleteRecordService(req as AuthRequest);
  res.json(result);
}

export async function transitionRecord(req: Request, res: Response) {
  const result = await transitionRecordService(req as AuthRequest);
  res.json(result);
}

/** Minimal form choices, not access to user administration or candidate profiles. */
export async function formOptions(req: Request, res: Response) {
  const r = req as AuthRequest;
  const module = String(req.params.module);
  if (!r.permissions[module]?.edit) check(r, module, "create");
  else check(r, module, "edit");
  const users = ["plans", "interviews", "offers", "evaluations"].includes(module)
    ? await query<any[]>(
        `SELECT id,name,email,role,department,data FROM users${module === "evaluations" ? "" : " WHERE active=TRUE"}`,
      )
    : [];
  const choices = users
    .filter(() => module !== "evaluations")
    .filter((u) =>
      module === "plans"
        ? u.department === "Phòng Tổ chức hành chính"
        : parseJson(u.data)?.title === "Trưởng phòng" || u.role === "DEPT_MANAGER",
    )
    .map((u) => ({
      id: String(u.id),
      name: u.name,
      email: u.email,
      department: u.department,
    }));
  const refs: Record<string, any[]> = {};
  if (module === "offers") {
    const editingId = typeof req.query.recordId === "string" ? req.query.recordId : "";
    if (editingId) {
      const editing = await getRecord(editingId);
      if (editing.module !== "offers") throw fail("Không tìm thấy offer.", 404);
      check(r, "offers", "edit", editing);
    }
    const offers = await query<any[]>(
      "SELECT id,data FROM records WHERE module='offers'",
    );
    const offeredCandidateIds = new Set(
      offers.filter(offer => String(offer.id) !== editingId)
        .map(offer => parseJson(offer.data).candidateId),
    );
    const candidates = (
      await query<any[]>("SELECT * FROM records WHERE module='candidates'")
    )
      .map(toRecord)
      .filter((candidate) => inScope(r, candidate));
    const evaluations = (
      await query<any[]>("SELECT * FROM records WHERE module='evaluations'")
    ).map(toRecord);
    const byCandidate = new Map<string, typeof evaluations>();
    for (const evaluation of evaluations) {
      const id = evaluation.data.candidateId;
      const items = byCandidate.get(id) || [];
      items.push(evaluation);
      byCandidate.set(id, items);
    }
    refs.candidates = candidates
      .filter(candidate => !offeredCandidateIds.has(candidate.id))
      .filter((candidate) =>
        isOfferEligible(candidate, byCandidate.get(candidate.id) || []),
      )
      .map((candidate) => ({
        ...candidate,
        data: Object.fromEntries(
          ["name", "position", "department"].map((key) => [key, candidate.data[key]]),
        ),
      }));
  }
  if (module === "evaluations" || module === "proposals") {
    const refModules =
      module === "evaluations" ? ["candidates", "interviews"] : ["positions"];
    for (const ref of refModules) {
      const rows = await query<any[]>("SELECT * FROM records WHERE module=?", [ref]);
      refs[ref] = rows
        .map(toRecord)
        .map(x => {
          if (ref !== "interviews") return x;
          const interviewer = users.find(u => String(u.id) === String(x.data.interviewer)) ||
            users.find(u => u.email && u.email === x.data.interviewerEmail);
          return { ...x, data: { ...x.data, interviewerTitle: interviewer
            ? parseJson(interviewer.data)?.title || roleLabels[interviewer.role as keyof typeof roleLabels] || ""
            : x.data.interviewerTitle || "" } };
        })
        .filter((x) => ref === "positions" || inScope(r, x))
        .filter((x) => ref !== "interviews" || x.status === "Đã hoàn thành")
        .filter((x) => ref !== "positions" || x.status === "Đang sử dụng")
        .map((x) => ({
          ...x,
          data: Object.fromEntries(
            [
              "name",
              "position",
              "department",
              "candidateId",
              "round",
              "interviewer",
              "interviewerName",
              "interviewerTitle",
              "scheduledAt",
              "format",
            ]
              .filter((k) => x.data[k] !== undefined)
              .map((k) => [k, x.data[k]]),
          ),
        }));
    }
    if (module === "evaluations") {
      const assigned = await query<any[]>(
        "SELECT id,data FROM records WHERE module='interviews' AND status<>'Đã hủy'",
      );
      const assignedInterviews = assigned.map((item) => ({ id: String(item.id), data: parseJson(item.data) })).filter(
        ({ data }) =>
          String(data.interviewer) === String(r.user.id) ||
          (r.user.email &&
            String(data.interviewerEmail || "").trim().toLowerCase() ===
              r.user.email.trim().toLowerCase()),
      );
      const candidateIds = new Set(assignedInterviews.map(({ data }) => data.candidateId));
      const interviewIds = new Set(assignedInterviews.map((item) => item.id));
      refs.candidates = refs.candidates.filter((candidate) => candidateIds.has(candidate.id));
      refs.interviews = refs.interviews.filter((interview) =>
        interviewIds.has(interview.id),
      );
    }
  }
  res.json({ users: choices, refs });
}
