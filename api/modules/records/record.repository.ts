import { query, toRecord } from "../../database/mysql.js";
import { type RecordItem } from "../../shared/domain.js";
import { fail } from "../../utils/http-error.js";

export async function getRecord(id: string) {
  const rows = await query<any[]>("SELECT * FROM records WHERE id=?", [id]);
  if (!rows.length) throw fail("Không tìm thấy dữ liệu.", 404);
  return toRecord(rows[0]) as RecordItem;
}
