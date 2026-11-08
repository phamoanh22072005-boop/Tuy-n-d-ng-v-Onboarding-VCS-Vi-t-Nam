import type { PoolConnection } from "mysql2/promise";
import { pool } from "../../database/mysql.js";

/** Commit the business mutation and its audit trail as one operation. */
export async function transaction<T>(
  work: (connection: PoolConnection) => Promise<T>,
): Promise<T> {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await work(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}
