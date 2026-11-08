import { auth } from "../../middleware/auth.js";
import { Router } from "express";
import { listRoles, updateRole, createRole } from "./roles.controller.js";

export const router = Router();
router.post("/roles", auth, createRole);
router.get("/roles", auth, listRoles);
router.put("/roles/:code", auth, updateRole);
