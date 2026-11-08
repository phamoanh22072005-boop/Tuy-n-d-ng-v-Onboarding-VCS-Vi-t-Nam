import { FolderOpen } from "lucide-react";

export function Empty({
  message = "Chưa có dữ liệu",
  hint = "Dữ liệu mới sẽ xuất hiện tại đây.",
}: {
  message?: string;
  hint?: string;
}) {
  return (
    <div className="empty">
      <FolderOpen size={32} />
      <h3>{message}</h3>
      <p>{hint}</p>
    </div>
  );
}

export function Forbidden() {
  return (
    <Empty
      message="Bạn không có quyền truy cập"
      hint="Liên hệ quản trị viên để được cấp quyền phù hợp."
    />
  );
}
