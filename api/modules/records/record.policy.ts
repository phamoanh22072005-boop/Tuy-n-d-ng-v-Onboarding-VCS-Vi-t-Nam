import { allowed, inScope, type AuthRequest } from "../../middleware/auth.js";
import { moduleMap, type RecordItem, type Action } from "../../shared/domain.js";
import { fail } from "../../utils/http-error.js";

export function check(
  req: AuthRequest,
  module: string,
  action: Action,
  record?: RecordItem,
) {
  if (module === "permissions" && req.user.role !== "ADMIN")
    throw fail("Chỉ quản trị viên được quản lý danh mục quyền.", 403);
  if (!moduleMap[module] || !allowed(req, module, action))
    throw fail("Bạn không có quyền thực hiện thao tác này.", 403);
  if (record && !inScope(req, record))
    throw fail("Dữ liệu nằm ngoài phạm vi được phân quyền.", 403);
}

export function editAllowed(r: RecordItem) {
  if (
    moduleMap[r.module].approval &&
    !["Bản nháp", "Yêu cầu chỉnh sửa"].includes(r.status)
  )
    throw fail("Chỉ chỉnh sửa bản nháp hoặc hồ sơ được yêu cầu chỉnh sửa.");
}
