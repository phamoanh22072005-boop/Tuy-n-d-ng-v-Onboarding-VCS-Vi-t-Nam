import { Role } from "../types/index";
import { moduleMap } from "../modules/index";

export function transition(role: Role, module: string, status: string, action: string) {
  const config = moduleMap[module];
  if (!config?.approval) throw new Error("Không hỗ trợ phê duyệt");
  const creator = role === "ADMIN" || role === config.creator;
  const approver = role === "ADMIN" || role === config.approval;
  if (
    action === "submit" &&
    creator &&
    ["Bản nháp", "Yêu cầu chỉnh sửa"].includes(status)
  )
    return "Chờ phê duyệt";
  if (action === "withdraw" && creator && status === "Chờ phê duyệt") return "Bản nháp";
  if (approver && status === "Chờ phê duyệt") {
    if (action === "approve") return "Được chấp nhận";
    if (action === "reject") return "Từ chối";
    if (action === "revision") return "Yêu cầu chỉnh sửa";
  }
  throw new Error("Không có quyền hoặc trạng thái không hợp lệ");
}
