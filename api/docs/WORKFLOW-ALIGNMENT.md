# Đối chiếu luồng hoạt động từ Google Docs — tab t.0

Nguồn: https://docs.google.com/document/d/19XzqKcokH4AkKJFd5-MWPiI-h3FGXc9eX1S4vE5BIek/edit?tab=t.0

Đã tải DOCX và đọc trực tiếp 6 sơ đồ trong `docs/workflow-diagrams/`. Bản TXT chỉ chứa tiêu đề, không phản ánh nội dung hình. Các sơ đồ là nguồn đối chiếu nghiệp vụ; việc lưu tài liệu này không đồng nghĩa đã triển khai tất cả các nhánh.

## 1. Đề xuất tuyển dụng — image1.png

Trưởng phòng ban tạo đề xuất, nhập vị trí và thông tin nhu cầu → lưu/gửi → HR xem xét → phê duyệt hoặc từ chối → cập nhật trạng thái và thông báo. Sơ đồ có nhánh sửa và gửi lại từ trưởng phòng.

Hiện có tạo nháp, gửi, HR chấp nhận/từ chối/yêu cầu sửa, thu hồi, lịch sử và thông báo. Cần xác nhận nhánh sửa sau từ chối: tài liệu trường dữ liệu giới hạn sửa ở Nháp/Yêu cầu chỉnh sửa, trong khi sơ đồ vẽ nhánh sửa sau quyết định từ chối. Chưa tự mở sửa trạng thái Từ chối để tránh thay đổi nghiệp vụ trái phần mô tả trước.

## 2. Kế hoạch tuyển dụng — image2.png

HR chọn đề xuất đã phê duyệt → nhập kế hoạch → gửi giám đốc → giám đốc phê duyệt hoặc yêu cầu chỉnh sửa → cập nhật và thông báo. HR có thể chỉnh sửa/gửi lại, theo dõi và điều chỉnh tiến độ.

Hiện có liên kết đề xuất được chấp nhận, gửi/phê duyệt/yêu cầu sửa/thu hồi và thông báo. Chưa có tiến độ thực hiện tuyển dụng riêng sau phê duyệt.

## 3. Quản lý và sàng lọc hồ sơ — image3.png

HR tạo JD/JS, đăng tin → ứng viên nộp hồ sơ → hệ thống nhận hồ sơ → HR xem/sàng lọc → hồ sơ phù hợp được đưa sang lên lịch phỏng vấn; không phù hợp chuyển từ chối và gửi thư.

Hiện có JD/JS, tin, nộp CV, HR cập nhật mức phù hợp/trạng thái, phát hiện hồ sơ trùng. Tìm kiếm và lọc chỉ thu hẹp danh sách, không tự chuyển trạng thái hoặc tạo lịch. Chỉ ứng viên ở trạng thái Lên lịch phỏng vấn được tạo lịch. Thư từ chối cần SMTP thật; AI chưa tích hợp.

## 4. Phỏng vấn và đánh giá — image4.png

HR lập lịch → hệ thống gửi thư → ứng viên phản hồi → HR nhận phản hồi → người phỏng vấn được thông báo → thực hiện buổi phỏng vấn/nhận xét → HR và phòng ban đánh giá → tổng hợp kết quả → phù hợp chuyển offer, không phù hợp gửi thư từ chối.

Đã triển khai xác nhận/từ chối lịch, phiếu đánh giá gắn lịch hoàn thành, tổng hợp HR và kết luận còn hiệu lực trước offer. Xem [INTERVIEW-WORKFLOW.md](INTERVIEW-WORKFLOW.md).

## 5. Offer — image5.png

HR đề xuất offer dựa trên kết quả phỏng vấn → giám đốc xét duyệt → duyệt hoặc yêu cầu sửa → HR gửi thư mời nhận việc → ứng viên xác nhận đồng ý/từ chối → HR tiếp nhận → cập nhật hồ sơ và chuyển tiếp.

Đã triển khai duyệt offer, gửi SMTP, liên kết phản hồi một lần với hạn theo giờ Việt Nam, thông báo HR và điều kiện ứng viên đồng ý trước tạo hồ sơ/hội nhập mới. Xem [OFFER-WORKFLOW.md](OFFER-WORKFLOW.md).

## 6. Hội nhập — image6.png

HR tạo kế hoạch → nhân viên mới nhận thư, nộp hồ sơ → HR kiểm tra và yêu cầu bổ sung nếu thiếu → cấp tài khoản/thiết bị → phòng ban tiếp nhận, giao việc/hướng dẫn → nhân viên thực hiện và báo cáo → HR theo dõi, phòng ban đánh giá cuối thử việc → quyết định trở thành nhân viên chính thức hoặc chấm dứt hội nhập.

Đã bổ sung nộp từng tài liệu qua portal riêng, HR kiểm tra/yêu cầu bổ sung và tiến độ theo file đã xác nhận. Xem [EMPLOYEE-DOCUMENTS-WORKFLOW.md](EMPLOYEE-DOCUMENTS-WORKFLOW.md). Kế hoạch 4 hoạt động hiện có vẫn giữ nguyên; Bàn giao tài khoản/thiết bị đã triển khai theo [HANDOVER-WORKFLOW.md](HANDOVER-WORKFLOW.md). Báo cáo, đánh giá cuối thử việc và kết quả chính thức/chấm dứt đã bổ sung: [PROBATION-WORKFLOW.md](PROBATION-WORKFLOW.md). Chưa đồng bộ HRIS, hợp đồng/bảng lương hoặc thu hồi tài sản/tài khoản.

## Trạng thái của lượt xử lý này

- Đã đọc 6 ảnh sơ đồ và lưu đối chiếu.
- Đã sửa bố cục thanh tìm/lọc candidates: desktop cùng hàng; mobile không tràn dropdown; tự đóng sidebar khi chuyển sang mobile.
- Tìm kiếm ứng viên hỗ trợ không dấu, hoa/thường, khoảng trắng, mã, email, số điện thoại. Giữ kết hợp AND với bộ lọc trạng thái/vị trí.
- Chưa thay đổi toàn bộ state machine theo các sơ đồ trong lượt này. Các nhánh thiếu cần triển khai cả backend, CSDL, UI và tests, không chỉ thêm nút hoặc đổi label.

## Cập nhật triển khai tiếp theo

Các khoảng trống tại mục 4 về phản hồi lịch, tổng hợp HR và ràng buộc trước offer đã được bổ sung. Trạng thái chi tiết và cách sử dụng xem [INTERVIEW-WORKFLOW.md](INTERVIEW-WORKFLOW.md); mục 5 đã bổ sung theo [OFFER-WORKFLOW.md](OFFER-WORKFLOW.md), các nhánh hội nhập nâng cao của mục 6 vẫn còn.

## Cập nhật thử việc

Mục 6 đã bổ sung báo cáo nhân viên, đánh giá phòng ban và quyết định HR. Phạm vi, thẩm quyền triển khai và giới hạn xem [PROBATION-WORKFLOW.md](PROBATION-WORKFLOW.md).
