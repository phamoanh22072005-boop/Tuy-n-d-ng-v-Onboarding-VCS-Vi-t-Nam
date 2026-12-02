import "./config/load-env.js";
import { mkdir } from "node:fs/promises";
import { createApp } from "./app.js";
import { uploadDir } from "./config/env.js";
import { pool } from "./database/mysql.js";
import { migrateRecords } from "./database/migrate-records.mjs";
import { initializePermissionCatalog } from "./database/permission-catalog.js";
import { startApplicationReviewWorker } from "./modules/ai/application-review-worker.js";
import { startJobExpiryWorker } from "./modules/public/job-expiry.service.js";
await mkdir(uploadDir, { recursive: true });
const migrationConnection = await pool.getConnection();
try {
  await migrateRecords(migrationConnection);
  await initializePermissionCatalog(migrationConnection);
} finally {
  migrationConnection.release();
}
const port = Number(process.env.PORT || 4000);
const server = createApp().listen(port, "127.0.0.1", () =>
  console.log("VCS API: http://127.0.0.1:" + port),
);
let closing = false;
const stopReviewWorker = startApplicationReviewWorker();
const stopJobExpiryWorker = startJobExpiryWorker();
async function shutdown() {
  if (closing) return;
  closing = true;
  server.close(async () => {
    await stopReviewWorker();
    await stopJobExpiryWorker();
    await pool.end();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10000).unref();
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
