import type { PoolConnection } from "mysql2/promise";
import { pool } from "../../database/mysql.js";
import { vietnamToday } from "../../shared/domain.js";

/** Persist the transition so internal lists, reports and public jobs agree. */
export async function closeExpiredJobs(conn: Pick<PoolConnection, "execute"> = pool) {
  await conn.execute(
    `UPDATE job_postings SET status='Đã đóng',version=version+1
     WHERE status='Đang đăng tuyển'
       AND JSON_UNQUOTE(JSON_EXTRACT(data,'$.endDate')) REGEXP '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
       AND JSON_UNQUOTE(JSON_EXTRACT(data,'$.endDate'))<?`,
    [vietnamToday()],
  );
}

export function startJobExpiryWorker() {
  let running: Promise<void> | undefined;
  const tick = () => {
    if (!running)
      running = closeExpiredJobs()
        .catch(() => console.error("Không thể cập nhật tin tuyển dụng hết hạn."))
        .finally(() => {
          running = undefined;
        });
  };
  tick();
  const timer = setInterval(tick, 60_000);
  timer.unref();
  return async () => {
    clearInterval(timer);
    await running;
  };
}
