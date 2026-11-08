import { config } from "dotenv";
import { fileURLToPath } from "node:url";
config({ path: fileURLToPath(new URL("../.env", import.meta.url)), quiet: true });
import mysql from "mysql2/promise";

// Backfill legacy JDs only when both name and department identify one position.
// Never overwrite an existing link or guess an ambiguous match.
const connection = await mysql.createConnection({
  host: process.env.DB_HOST || "127.0.0.1",
  port: Number(process.env.DB_PORT || 3307),
  user: process.env.DB_USER || "vcs",
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || "vcs_talent",
});
try {
  await connection.beginTransaction();
  const [positionsRows] = await connection.execute("SELECT id,code,module,data FROM positions FOR UPDATE");
  const [jdRows] = await connection.execute("SELECT id,code,module,data FROM job_descriptions FOR UPDATE");
  const rows = [...positionsRows, ...jdRows];
  const records = rows.map(row => ({ ...row, data: typeof row.data === "string" ? JSON.parse(row.data) : row.data }));
  const positions = records.filter(row => row.module === "positions");
  for (const jd of records.filter(row => row.module === "jobDescriptions" && !row.data.positionId)) {
    const matches = positions.filter(position => position.data.name === jd.data.position && position.data.department === jd.data.department);
    if (matches.length !== 1) {
      console.log(`Skipped ${jd.code}: ${matches.length} matching positions`);
      continue;
    }
    await connection.execute("UPDATE job_descriptions SET data=JSON_SET(data,'$.positionId',?),version=version+1,updated_at=CURRENT_TIMESTAMP WHERE id=?", [matches[0].id, jd.id]);
    console.log(`Linked ${jd.code} to ${matches[0].code}`);
  }
  await connection.commit();
} catch (error) {
  await connection.rollback();
  throw error;
} finally {
  await connection.end();
}
