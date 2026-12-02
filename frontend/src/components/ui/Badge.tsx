export function Badge({ status }: { status: string }) {
  const cls = [
    "Phù hợp",
    "Nhân viên chính thức",
    "Đã ghi nhận nhận bàn giao",
    "Đã xác nhận",
    "Đồng ý nhận việc",
    "Được chấp nhận",
    "Đã hoàn thành",
    "Đã kết luận",
    "Xác nhận tham gia",
    "Đang sử dụng",
    "Kết thúc hội nhập",
    "Hoạt động",
    "Đã đủ hồ sơ",
  ].includes(status)
    ? "green"
    : [
          "Chấm dứt sau thử việc",
          "Từ chối nhận việc",
          "Hết hạn phản hồi",
          "Không phù hợp",
          "Không phù hợp - Vòng CV",
          "Không phù hợp - Vòng PV",
          "Chấm dứt hợp đồng",
          "Kết thúc tuyển dụng",
          "Từ chối",
          "Đã hủy",
          "Khóa",
          "Chấm dứt hội nhập",
          "Chưa đạt",
        ].includes(status)
      ? "red"
      : [
            "Chờ đánh giá thử việc",
            "Chờ kết luận",
            "Chờ HR quyết định",
            "Chờ hiệu lực quyết định",
            "Chờ bàn giao",
            "Đã bàn giao – Chờ xác nhận nhận",
            "Chờ kiểm tra",
            "Chờ kiểm tra hồ sơ",
            "Yêu cầu bổ sung",
            "Chờ phản hồi",
            "Chờ phê duyệt",
            "Yêu cầu chỉnh sửa",
            "Chờ lên lịch phỏng vấn",
            "Cân nhắc",
            "Đã lên lịch phỏng vấn",
            "Chưa đủ hồ sơ",
          ].includes(status)
        ? "amber"
        : [
              "Lên lịch phỏng vấn",
              "Đang hội nhập",
              "Chuẩn bị hội nhập",
              "Tiếp tục hội nhập",
              "Đang được đề xuất offer",
              "Đang đăng tuyển",
              "Đã gửi thư mời",
            ].includes(status)
          ? "blue"
          : "gray";
  return (
    <span className={`badge ${cls}`}>
      <span />
      {status}
    </span>
  );
}
