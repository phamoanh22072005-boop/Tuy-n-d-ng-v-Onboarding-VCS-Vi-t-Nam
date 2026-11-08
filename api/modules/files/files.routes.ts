import { auth } from "../../middleware/auth.js";
import { Router } from "express";
import { authorizeUpload, uploadPrivateFile, downloadFile } from "./files.controller.js";
import { upload } from "./upload.service.js";

export const router = Router();
router.post("/files", auth, authorizeUpload, upload.single("file"), uploadPrivateFile);
router.get("/files/:id", auth, downloadFile);
