import { rateLimit } from "express-rate-limit";

export const loginLimit = rateLimit({ windowMs: 15 * 60000, limit: 30 });

export const publicLimit = rateLimit({ windowMs: 15 * 60000, limit: 20 });
