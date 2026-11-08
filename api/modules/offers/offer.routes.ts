import { Router } from "express";
import { publicLimit } from "../../middleware/rate-limits.js";
import { previewOfferInvitation, replyToOffer } from "./offer.controller.js";
export const router = Router();
router.post("/public/offer-invitation", publicLimit, previewOfferInvitation);
router.post("/public/offer-response", publicLimit, replyToOffer);
