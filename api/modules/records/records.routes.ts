import { auth } from "../../middleware/auth.js";
import { Router } from "express";
import {
  listRecords,
  formOptions,
  getRecordHistory,
  createRecord,
  updateRecord,
  deleteRecord,
  transitionRecord,
} from "./records.controller.js";

export const router = Router();
router.get("/records/:module/form-options", auth, formOptions);
router.get("/records/:module", auth, listRecords);
router.get("/records/:module/:id/history", auth, getRecordHistory);
router.post("/records/:module", auth, createRecord);
router.put("/records/:module/:id", auth, updateRecord);
router.delete("/records/:module/:id", auth, deleteRecord);
router.post("/records/:module/:id/transition", auth, transitionRecord);
