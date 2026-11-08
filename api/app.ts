import { router as probationRouter } from "./modules/probation/probation.routes.js";
import { router as handoverRouter } from "./modules/handover/handover.routes.js";
import { router as employeeDocumentsRouter } from "./modules/employee-documents/employee-documents.routes.js";
import { router as offerRouter } from "./modules/offers/offer.routes.js";
import { router as interviewRouter } from "./modules/interviews/interview.workflow.js";
import "./config/load-env.js";
import express from "express";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { production } from "./config/env.js";
import { requestProtection } from "./middleware/request-protection.js";
import { errorHandler } from "./middleware/error-handler.js";
import { router as dashboardRouter } from "./modules/dashboard/dashboard.routes.js";
import { router as authRouter } from "./modules/auth/auth.routes.js";
import { router as recordsRouter } from "./modules/records/records.routes.js";
import { router as rolesRouter } from "./modules/roles/roles.routes.js";
import { router as mailRouter } from "./modules/mail/mail.routes.js";
import { router as filesRouter } from "./modules/files/files.routes.js";
import { router as publicRouter } from "./modules/public/public.routes.js";
import { router as aiRouter } from "./modules/ai/ai.routes.js";
import { router as candidatePortalRouter } from "./modules/candidate-portal/portal.routes.js";
export function createApp() {
  const app = express();
  app.use(helmet({ contentSecurityPolicy: production ? undefined : false }));
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());
  app.use(
    "/api",
    rateLimit({
      windowMs: 60000,
      limit: 300,
      standardHeaders: true,
      legacyHeaders: false,
    }),
    requestProtection,
  );
  app.use("/api", candidatePortalRouter);
  app.use("/api", aiRouter);
  app.use("/api", dashboardRouter);
  app.use("/api", authRouter);
  app.use("/api", recordsRouter);
  app.use("/api", rolesRouter);
  app.use("/api", mailRouter);
  app.use("/api", filesRouter);
  app.use("/api", publicRouter);
  app.use("/api", interviewRouter);
  app.use("/api", offerRouter);
  app.use("/api", employeeDocumentsRouter);
  app.use("/api", handoverRouter);
  app.use("/api", probationRouter);
  app.use("/api", (_req, res) => res.status(404).json({ message: "API không tồn tại." }));
  app.use(errorHandler);
  return app;
}
