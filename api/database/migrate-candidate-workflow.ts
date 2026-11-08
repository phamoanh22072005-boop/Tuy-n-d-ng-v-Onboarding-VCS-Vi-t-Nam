import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { pool } from "./mysql.js";
import { legacyCandidateStatuses } from "../shared/policies/candidate-workflow.js";

// Preview by default. --apply changes labels only, keeping a rollback snapshot.
const apply = process.argv.includes("--apply");
const conn = await pool.getConnection();
try {
  await conn.beginTransaction();
  const [rows] = await conn.execute<any[]>(
    "SELECT id,status,version FROM candidates WHERE module='candidates' FOR UPDATE",
  );
  const changes = rows.filter((row) => legacyCandidateStatuses[row.status]);
  if (apply && changes.length) {
    const directory = new URL("../../test-results/", import.meta.url);
    mkdirSync(directory, { recursive: true });
    writeFileSync(
      fileURLToPath(new URL(`candidate-status-backup-${Date.now()}.json`, directory)),
      JSON.stringify(changes, null, 2),
    );
    for (const row of changes)
      await conn.execute(
        "UPDATE candidates SET status=?,version=version+1 WHERE id=? AND version=?",
        [legacyCandidateStatuses[row.status], row.id, row.version],
      );
  }
  await conn.commit();
  console.log(
    JSON.stringify({
      apply,
      count: changes.length,
      labels: [...new Set(changes.map((row) => row.status))],
    }),
  );
} catch (error) {
  await conn.rollback();
  throw error;
} finally {
  conn.release();
  await pool.end();
}
