import { Router } from "express";
import { auth } from "../../middleware/auth.js";
import { rateLimit } from "express-rate-limit";
const documentLimit = rateLimit({ windowMs: 15 * 60000, limit: 60 });
import { upload } from "../files/upload.service.js";
import {
  enableEmployeeDocumentChecklist,
  requestEmployeeDocuments,
  previewEmployeeDocuments,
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
  "/records/employeeFiles/:id/document-request",
  auth,
  requestEmployeeDocuments,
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
router.post("/public/employee-documents", documentLimit, previewEmployeeDocuments);
router.post(
  "/public/employee-documents/:index/upload",
  documentLimit,
  authorizeDocumentUpload,
  upload.single("file"),
  uploadEmployeeDocument,
);
