import { auth } from "../../middleware/auth.js";
import { Router } from "express";
import { previewMail, deliverMail } from "./mail.controller.js";

export const router = Router();
router.get("/records/:module/:id/mail", auth, previewMail);
router.post("/records/:module/:id/mail", auth, deliverMail);
