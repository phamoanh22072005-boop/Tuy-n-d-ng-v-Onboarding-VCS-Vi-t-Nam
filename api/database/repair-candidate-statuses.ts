// Repair only known corrupted candidate labels; preserve all other record data.
import { pool } from "./mysql.js";
const replacements: [string, string][] = [["Ch? s?ng l?c", "Ch\u1edd s\u00e0ng l\u1ecdc"], ["L?n l?ch ph?ng v?n", "L\u00ean l\u1ecbch ph\u1ecfng v\u1ea5n"], ["Ch? l?n l?ch ph?ng v?n", "Ch\u1edd l\u00ean l\u1ecbch ph\u1ecfng v\u1ea5n"], ["Kh?ng ph? h?p", "Kh\u00f4ng ph\u00f9 h\u1ee3p"], ["?? l?n l?ch ph?ng v?n", "\u0110\u00e3 l\u00ean l\u1ecbch ph\u1ecfng v\u1ea5n"], ["T? ch?i ph?ng v?n", "T\u1eeb ch\u1ed1i ph\u1ecfng v\u1ea5n"], ["Kh?ng ??t y?u c?u ph?ng v?n", "Kh\u00f4ng \u0111\u1ea1t y\u00eau c\u1ea7u ph\u1ecfng v\u1ea5n"], ["??t y?u c?u ph?ng v?n", "\u0110\u1ea1t y\u00eau c\u1ea7u ph\u1ecfng v\u1ea5n"], ["L?n l?ch ph?ng v?n b? sung", "L\u00ean l\u1ecbch ph\u1ecfng v\u1ea5n b\u1ed5 sung"], ["?ang ???c ?? xu?t offer", "\u0110ang \u0111\u01b0\u1ee3c \u0111\u1ec1 xu\u1ea5t offer"], ["Chu?n b? h?i nh?p", "Chu\u1ea9n b\u1ecb h\u1ed9i nh\u1eadp"], ["K?t th?c tuy?n d?ng", "K\u1ebft th\u00fac tuy\u1ec3n d\u1ee5ng"], ["?ang h?i nh?p", "\u0110ang h\u1ed9i nh\u1eadp"], ["Nh?n vi?n ch?nh th?c", "Nh\u00e2n vi\u00ean ch\u00ednh th\u1ee9c"], ["Ti?p t?c h?i nh?p", "Ti\u1ebfp t\u1ee5c h\u1ed9i nh\u1eadp"]];
const conn = await pool.getConnection();
try {
  await conn.beginTransaction();
  let updated = 0;
  for (const [oldStatus, status] of replacements) {
    const [result] = await conn.execute<any>(
      "UPDATE candidates SET status=?, version=version+1 WHERE module='candidates' AND BINARY status=BINARY ?",
      [status, oldStatus],
    );
    updated += result.affectedRows;
  }
  await conn.commit();
  console.log(`Repaired ${updated} candidate status labels.`);
} catch (error) {
  await conn.rollback();
  throw error;
} finally {
  conn.release();
  await pool.end();
}
