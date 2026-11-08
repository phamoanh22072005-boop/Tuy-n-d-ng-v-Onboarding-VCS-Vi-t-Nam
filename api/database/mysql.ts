import "../config/load-env.js";
import mysql from "mysql2/promise";
import { recordTable } from "./record-tables.mjs";
export const pool = mysql.createPool({
  host: process.env.DB_HOST || "127.0.0.1",
  port: Number(process.env.DB_PORT || 3307),
  user: process.env.DB_USER || "vcs",
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || "vcs_talent",
  waitForConnections: true,
  connectionLimit: 10,
  dateStrings: true,
  charset: "utf8mb4",
});
export async function query<T = any>(sql: string, params: any[] = []): Promise<T> {
  const [rows] = await pool.execute(sql, params);
  return rows as T;
}
export const parseJson = (value: any) =>
  typeof value === "string" ? JSON.parse(value) : value;
// For maintenance callers that only have an ID. Transactional application code
// should resolve from its already validated module and use the same connection.
export async function recordTableForId(id: string): Promise<string> {
  const rows = await query<any[]>("SELECT module FROM records WHERE id=?", [id]);
  if (rows.length !== 1) throw new Error(`Record not found: ${id}`);
  return recordTable(rows[0].module);
}
export function toRecord(row: any) {
  return {
    id: row.id,
    code: row.code,
    module: row.module,
    data: parseJson(row.data),
    status: row.status,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    version: row.version,
  };
}
