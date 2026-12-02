import { Router } from "express";
import { auth } from "../../middleware/auth.js";
import { upload } from "../files/upload.service.js";
import {
  enableEmployeeDocumentChecklist,
  authorizeDocumentUpload,
  uploadEmployeeDocument,
  reviewEmployeeDocument,
} from "./employee-documents.controller.js";
export const router = Router();
router.post(
  "/records/employeeFiles/:id/document-checklist/enable",
  auth,
  enableEmployeeDocumentChecklist,
);
router.post(
  "/records/employeeFiles/:id/documents/:index/upload",
  auth,
  authorizeDocumentUpload,
  upload.single("file"),
  uploadEmployeeDocument,
);
router.post(
  "/records/employeeFiles/:id/documents/:index/review",
  auth,
  reviewEmployeeDocument,
);
