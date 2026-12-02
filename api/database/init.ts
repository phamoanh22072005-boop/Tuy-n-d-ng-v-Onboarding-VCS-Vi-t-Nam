import "../config/load-env.js";
import mysql from "mysql2/promise";
import { readFile } from "node:fs/promises";
import { migrateRecords } from "./migrate-records.mjs";
import { initializePermissionCatalog } from "./permission-catalog.js";
const db = process.env.DB_NAME || "vcs_talent";
if (!/^[a-zA-Z0-9_]+$/.test(db)) throw new Error("Invalid DB_NAME");
const conn = await mysql.createConnection({
  host: process.env.DB_HOST || "127.0.0.1",
  port: Number(process.env.DB_PORT || 3307),
  user: process.env.DB_USER || "vcs",
  password: process.env.DB_PASSWORD,
  database: db,
});
for (const sql of (await readFile(new URL("../sql/schema.sql", import.meta.url), "utf8"))
  .split(";")
  .filter((x) => x.trim()))
  await conn.query(sql);
await migrateRecords(conn);
await initializePermissionCatalog(conn);
await conn.end();
console.log("MySQL schema initialized.");
