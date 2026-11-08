import { query, toRecord } from "../../database/mysql.js";
import { automaticallyReviewApplication } from "./automatic-application-review.js";
import { aiJobDue } from "./provider-error.js";

export function startApplicationReviewWorker() {
  let stopped = false;
  let running: Promise<void> | undefined;
  async function run() {
    const rows = await query<any[]>(
      "SELECT * FROM records WHERE module='candidates' AND created_by IS NULL AND JSON_UNQUOTE(JSON_EXTRACT(data,'$.applicationChannel'))='public_web' AND JSON_UNQUOTE(JSON_EXTRACT(data,'$.automaticAiReview.status')) IN ('pending','processing','retry_wait') ORDER BY created_at ASC",
    );
    for (const row of rows) {
      if (stopped) break;
      const candidate = toRecord(row);
      if (aiJobDue(candidate.data.automaticAiReview)) {
        try {
          await automaticallyReviewApplication(candidate.id);
        } catch (error) {
          console.error(
            "CV queue attempt failed",
            candidate.code,
            error instanceof Error ? error.message : "unknown",
          );
        }
      }
    }
  }
  const tick = () => {
    if (stopped || running) return;
    running = run()
      .catch((error) =>
        console.error(
          "CV queue unavailable",
          error instanceof Error ? error.message : "unknown",
        ),
      )
      .finally(() => {
        running = undefined;
      });
  };
  const timer = setInterval(tick, 1000);
  timer.unref();
  tick();
  return async () => {
    stopped = true;
    clearInterval(timer);
    await running;
  };
}
