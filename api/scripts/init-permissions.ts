import "../config/load-env.js";
import { pool } from "../database/mysql.js";
import { initializePermissionCatalog } from "../database/permission-catalog.js";

const conn = await pool.getConnection();
try {
  console.log(JSON.stringify(await initializePermissionCatalog(conn)));
} finally {
  conn.release();
  await pool.end();
}
