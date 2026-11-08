import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { fail } from "../../utils/http-error.js";
export const responseTokenSchema = z.string().regex(/^[a-f0-9]{64}$/);
export const candidateReplySchema = z.object({
  token: responseTokenSchema,
  answer: z.enum(["accepted", "declined"]),
  note: z.string().trim().max(2000).optional(),
});
export const hashResponseToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");
export function createResponseLink(path: string) {
  const origin = new URL(process.env.APP_URL || "http://localhost:5173");
  if (!["http:", "https:"].includes(origin.protocol)) throw fail("APP_URL không hợp lệ.");
  const token = randomBytes(32).toString("hex");
  return {
    tokenHash: hashResponseToken(token),
    url: new URL(`${path}#${token}`, origin).toString(),
  };
}
