import { auth } from "../../middleware/auth.js";
import { Router } from "express";
import { loginLimit } from "../../middleware/rate-limits.js";
import { login, logout, getCurrentUser } from "./auth.controller.js";

export const router = Router();
router.post("/auth/login", loginLimit, login);
router.post("/auth/logout", logout);
router.get("/auth/me", auth, getCurrentUser);
