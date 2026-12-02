import { Router } from "express";
import { publicLimit } from "../../middleware/rate-limits.js";
import { previewOfferInvitation, replyToOffer, recordOfferResponse } from "./offer.controller.js";
import { auth } from "../../middleware/auth.js";
export const router = Router();
router.post("/offers/:id/response", auth, recordOfferResponse);
router.post("/public/offer-invitation", publicLimit, previewOfferInvitation);
router.post("/public/offer-response", publicLimit, replyToOffer);
