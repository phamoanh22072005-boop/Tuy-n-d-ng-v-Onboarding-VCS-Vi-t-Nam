import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { auth } from "../../middleware/auth.js";
import {
  requestProbationReport,
  previewProbationReport,
  submitProbationReport,
  evaluateProbation,
  saveProbationDraft,
  assessProbationHr,
  saveProbationHrDraft,
  saveProbationHr,
  decideProbation,
  probationEmployeeInfo,
  deleteProbationEvaluation,
} from "./probation.controller.js";
const limit = rateLimit({ windowMs: 15 * 60000, limit: 60 });
export const router = Router();
router.get(
  "/records/onboarding/:id/probation/employee-info",
  auth,
  probationEmployeeInfo,
);
router.post("/records/onboarding/:id/probation/request", auth, requestProbationReport);
router.post("/records/onboarding/:id/probation/report", auth, submitProbationReport);
router.post("/records/onboarding/:id/probation/draft", auth, saveProbationDraft);
router.delete("/records/onboarding/:id/probation/evaluation", auth, deleteProbationEvaluation);
router.post("/records/onboarding/:id/probation/evaluate", auth, evaluateProbation);
router.post("/records/onboarding/:id/probation/hr-assess", auth, assessProbationHr);
router.post("/records/onboarding/:id/probation/hr-draft", auth, saveProbationHrDraft);
router.post("/records/onboarding/:id/probation/hr-save", auth, saveProbationHr);
router.post("/records/onboarding/:id/probation/decide", auth, decideProbation);
router.post("/public/probation-report", limit, previewProbationReport);
router.post("/public/probation-report/submit", limit, submitProbationReport);
