import { Router } from "express";
import { listPublicJobs, uploadPublicFile, applyToJob } from "./public.controller.js";
import { publicLimit } from "../../middleware/rate-limits.js";
import { upload } from "../files/upload.service.js";

export const router = Router();
router.get("/public/jobs", listPublicJobs);
router.post("/public/files", publicLimit, upload.single("file"), uploadPublicFile);
router.post("/public/apply", publicLimit, applyToJob);
