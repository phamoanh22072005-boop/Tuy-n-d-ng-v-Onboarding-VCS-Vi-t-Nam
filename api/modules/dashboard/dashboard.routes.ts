import { auth } from "../../middleware/auth.js";
import { Router } from "express";
import {
  healthCheck,
  getDashboard,
  listNotifications,
  markNotificationsRead,
} from "./dashboard.controller.js";

export const router = Router();
router.get("/health", healthCheck);
router.get("/dashboard", auth, getDashboard);
router.get("/notifications", auth, listNotifications);
router.post("/notifications/read", auth, markNotificationsRead);
