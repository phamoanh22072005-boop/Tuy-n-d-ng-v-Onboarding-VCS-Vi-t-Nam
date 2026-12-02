import { randomUUID } from "node:crypto";
import type { Connection } from "mysql2/promise";
import { modules } from "../shared/modules/index.js";

const actions = {
  view: "Xem",
  create: "Thêm",
  edit: "Sửa",
  delete: "Xóa",
  approve: "Phê duyệt",
};

/** Initialize an empty catalog. Existing entries and role grants are never rewritten. */
export async function initializePermissionCatalog(conn: Connection) {
  const [locks]: any = await conn.execute(
    "SELECT GET_LOCK(CONCAT(DATABASE(), ':permission-catalog'), 15) acquired",
  );
  if (Number(locks[0].acquired) !== 1)
    throw new Error("Không lấy được khóa khởi tạo danh mục quyền.");
  try {
    await conn.beginTransaction();
    try {
      const [existing]: any = await conn.execute(
        "SELECT id FROM permission_profiles FOR UPDATE",
      );
      if (existing.length) {
        await conn.commit();
        return { created: 0, total: existing.length };
      }
      let created = 0;
      for (const module of modules) {
        const prefix = module.key.replace(/([a-z])([A-Z])/g, "$1_$2").toUpperCase();
        for (const [action, label] of Object.entries(actions)) {
          const id = randomUUID();
          await conn.execute(
            "INSERT INTO permission_profiles(id,code,module,data,status,created_by) VALUES(?,?,?,?,?,NULL)",
            [
              id,
              `PQ-${id}`,
              "permissions",
              JSON.stringify({
                permissionCode: `${prefix}_${action.toUpperCase()}`,
                name: `${label} · ${module.label}`,
                moduleKey: module.key,
                action,
                description: `Cho phép ${label.toLowerCase()} trong chức năng ${module.label}.`,
              }),
              "Hoạt động",
            ],
          );
          created++;
        }
      }
      await conn.commit();
      return { created, total: created };
    } catch (error) {
      await conn.rollback();
      throw error;
    }
  } finally {
    await conn.execute("SELECT RELEASE_LOCK(CONCAT(DATABASE(), ':permission-catalog'))");
  }
}
