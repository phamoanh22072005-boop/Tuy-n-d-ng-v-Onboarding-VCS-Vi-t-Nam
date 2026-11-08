import { Router } from "express";
import { auth } from "../../middleware/auth.js";
import { mutateHandover } from "./handover.controller.js";
export const router = Router();
router.post("/records/onboarding/:id/handover", auth, mutateHandover);
