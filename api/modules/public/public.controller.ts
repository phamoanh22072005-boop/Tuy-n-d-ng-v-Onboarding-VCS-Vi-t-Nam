import { applicationPlan } from "../../shared/policies/application-plan.js";
import { candidateStatuses } from "../records/candidate-status.js";
import { sendApplicationReceipt } from "../mail/application-receipt.js";
import { getRecord } from "../records/record.repository.js";
import { randomUUID, createHash } from "node:crypto";
import { z } from "zod";
import { query, pool, toRecord } from "../../database/mysql.js";
import { dataSchema, vietnamToday, type Data } from "../../shared/domain.js";
import type { Request, Response } from "express";
import { openJobs } from "./job.repository.js";
import { saveUpload } from "../files/upload.service.js";
import { fail } from "../../utils/http-error.js";
import { markDuplicates } from "../../shared/policies/record-data.js";

export async function listPublicJobs(_req: Request, res: Response) {
  return res.json(await openJobs());
}

export function uploadPublicFile(req: Request, res: Response) {
  return saveUpload(req, res, true);
}

export async function applyToJob(req: Request, res: Response) {
  const body = z
    .object({
      jobId: z.string().uuid(),
      fileToken: z.string().uuid(),
      data: z.unknown(),
      consent: z.literal(true),
    })
    .parse(req.body);
  const job = (await openJobs()).find((j) => j.id === body.jobId);
  if (!job) throw fail("Tin tuyển dụng đã đóng hoặc hết hạn.");
  const storedJob = await getRecord(job.id);
  const plans = (
    await query<any[]>(
      "SELECT * FROM records WHERE module='plans' AND status='Được chấp nhận'",
    )
  ).map(toRecord);
  const plan = applicationPlan(
    storedJob,
    plans,
    new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }),
  );
  const data = dataSchema("candidates").parse({
    ...(body.data as Data),
    position: job.data.position,
    department: job.data.department,
    planId: plan?.id || "",
    source: "Website VCS",
    fit: undefined,
  }) as Data;
  if (!data.cvFile) throw fail("Vui lòng tải CV.");
  const files = await query<any[]>(
    "SELECT * FROM files WHERE id=? AND public_token_hash=? AND created_at>DATE_SUB(NOW(),INTERVAL 1 HOUR)",
    [data.cvFile, createHash("sha256").update(body.fileToken).digest("hex")],
  );
  if (!files.length) throw fail("CV đã hết hạn hoặc không hợp lệ. Vui lòng tải lại.");
  const id = randomUUID();
  const code = `UV-${new Date().getFullYear()}-${id.slice(0, 6).toUpperCase()}`;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [available] = await conn.execute<any[]>(
      "SELECT id FROM job_postings WHERE id=? AND module='jobs' AND status='Đang đăng tuyển' AND (JSON_UNQUOTE(JSON_EXTRACT(data,'$.endDate'))>=? OR JSON_EXTRACT(data,'$.endDate') IS NULL) FOR UPDATE",
      [body.jobId, vietnamToday()],
    );
    if (!available.length) throw fail("Tin tuyển dụng đã đóng hoặc hết hạn.");
    const [claimed] = await conn.execute<any>(
      "UPDATE files SET public_token_hash=NULL WHERE id=? AND public_token_hash=? AND created_at>DATE_SUB(NOW(),INTERVAL 1 HOUR)",
      [data.cvFile, createHash("sha256").update(body.fileToken).digest("hex")],
    );
    if (!claimed.affectedRows) throw fail("CV đã được sử dụng.");
    await conn.execute(
      "INSERT INTO candidates (id,code,module,data,status) VALUES (?,?,'candidates',?,?)",
      [
        id,
        code,
        JSON.stringify({
          ...data,
          jobId: job.id,
          applicationChannel: "public_web",
          automaticAiReview: {
            status: "pending",
            queuedAt: new Date().toISOString(),
            logs: [
              {
                at: new Date().toISOString(),
                attempt: 0,
                stage: "queue",
                status: "pending",
              },
            ],
          },
          consentAt: new Date().toISOString(),
        }),
        candidateStatuses.screening,
      ],
    );
    const [candidateRows] = await conn.execute<any[]>(
      "SELECT * FROM records WHERE module='candidates'",
    );
    const duplicate = markDuplicates(candidateRows.map(toRecord)).find(
      (candidate) => candidate.id === id,
    )?.duplicate;
    const hrs = await query<any[]>(
      "SELECT id FROM users WHERE role='HR' AND active=TRUE",
    );
    for (const h of hrs)
      await conn.execute(
        "INSERT INTO notifications (user_id,title,record_id,module) VALUES (?,?,?,?)",
        [
          h.id,
          `Hồ sơ ứng tuyển mới${duplicate ? " (trùng hồ sơ)" : ""}: ${data.name}`,
          id,
          "candidates",
        ],
      );
    await conn.commit();
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
  const receipt = getRecord(id)
    .then(sendApplicationReceipt)
    .catch(() => "failed" as const);
  // Only the durable queue worker runs AI; this request only accepts the application.
  const confirmationEmail = await receipt;
  res.status(201).json({
    confirmationEmail,
    code,
    message: "Hồ sơ đã được gửi. HR sẽ liên hệ qua email của bạn.",
  });
}
