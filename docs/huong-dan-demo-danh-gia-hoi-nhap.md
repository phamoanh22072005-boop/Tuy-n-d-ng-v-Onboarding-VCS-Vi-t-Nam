# Thử đánh giá Trưởng phòng và kết luận HR

Mở [Đánh giá hội nhập](http://127.0.0.1:3000/onboardingEvaluations).
Đây là dữ liệu giả lập, được nhận biết bằng tên `(DEMO)` và mã `HN-DEMO-EVAL-*`.

## Tài khoản

| Vai trò                | Tên đăng nhập  | Mật khẩu demo ban đầu |
| ---------------------- | -------------- | --------------------- |
| HR                     | `demo_hr`      | `Vcs@2026Demo!`       |
| Trưởng phòng Công nghệ | `demo_manager` | `Vcs@2026Demo!`       |

Hai tài khoản dành riêng cho demo. Chạy lại script giữ nguyên tài khoản và mật khẩu đã đổi.

## Hồ sơ để thử

| Mã              | Nhân viên giả lập      | Trạng thái khi tạo                                | Cách thử                                                   |
| --------------- | ---------------------- | ------------------------------------------------- | ---------------------------------------------------------- |
| HN-DEMO-EVAL-01 | Nguyễn An Khang (DEMO) | Chưa lập phiếu                                    | Đăng nhập Trưởng phòng để thêm phiếu, lưu nháp rồi gửi HR. |
| HN-DEMO-EVAL-02 | Trần Minh Thư (DEMO)   | Trưởng phòng đề xuất đạt, chưa có đánh giá HR     | Đăng nhập HR, xem đánh giá rồi bấm **Kết luận**.           |
| HN-DEMO-EVAL-03 | Lê Gia Huy (DEMO)      | Trưởng phòng đề xuất gia hạn, chưa có đánh giá HR | Thử nhận xét khác biệt và đề xuất gia hạn.                 |
| HN-DEMO-EVAL-04 | Phạm Bảo Ngọc (DEMO)   | Đã có đánh giá Trưởng phòng và HR                 | Mở **Kết luận** để xem hoặc cập nhật nhận xét HR.          |

Các hồ sơ đã có offer đồng ý nhận việc, hồ sơ nhân viên có Sơ yếu lý lịch và Giấy khám sức khỏe, bàn giao hoàn tất và một báo cáo thử việc. Ngày hết thử việc được đặt là ngày trước khi tạo để có thể lưu đánh giá ngay. Hai mục tài liệu dùng chung một tệp văn bản ghi rõ DEMO, không chứa chứng từ thật. Trong tab **Checklist tài liệu**, HR chỉ cần chọn file để tải lên hoặc thay thế; không có bước xác nhận riêng.

## HR nhập kết luận

1. Đăng nhập `demo_hr`, vào **Đánh giá hội nhập**, tìm `HN-DEMO-EVAL-02`.
2. Bấm biểu tượng **Xem** để đọc phiếu đánh giá của Trưởng phòng.
3. Bấm **Kết luận** ở cuối màn hình. Hệ thống mở biểu mẫu **Đánh giá của phòng Nhân sự**.
4. Chọn **Đồng ý với đánh giá của đơn vị** ở phần kết quả công việc và **Đồng ý** ở phần đánh giá năng lực.
5. Nhập nhận xét, ví dụ: “Nhân viên đáp ứng yêu cầu vị trí, phối hợp tốt. Cần bổ sung kỹ năng viết tài liệu.”
6. Chọn **Ký hợp đồng chính thức**, bấm **Lưu đánh giá HR**.
7. Lưu thành công sẽ đóng biểu mẫu và cột **Trạng thái** chuyển ngay thành **Đã kết luận**. Mở lại **Kết luận** để kiểm tra nội dung đã lưu.

Với hồ sơ `03`, có thể chọn **Không đồng ý**, nhập lý do/nội dung khác biệt, rồi chọn **Gia hạn thời gian hội nhập**. Lưu đánh giá HR chỉ ghi nhận nhận xét và đề xuất; không tự ban hành quyết định, đổi ngày gia hạn hoặc ký hợp đồng.

Với phiếu đánh giá hội nhập hiện hành, Trưởng phòng có thể gửi phiếu đủ nội dung cho HR dù hồ sơ/bàn giao chưa hoàn tất, chưa đến hạn thử việc hoặc chưa có báo cáo tự nộp của nhân viên. Sau khi gửi, phiếu Trưởng phòng và báo cáo đợt này khóa sửa. HR có thể lưu kết luận đầy đủ cho phiếu đã gửi. Các thao tác đánh giá không tự hoàn tất hồ sơ, bàn giao hoặc ban hành quyết định; quyết định thử việc vẫn kiểm tra hồ sơ, bàn giao và hạn thử việc. Biểu mẫu cuối thử việc cũ giữ các điều kiện ban đầu.

Đánh giá hội nhập chỉ có ba trạng thái: **Nháp** khi Trưởng phòng đang lập phiếu; **Chờ kết luận** sau khi Trưởng phòng gửi phiếu; **Đã kết luận** sau khi HR lưu kết luận đầy đủ. Chỉ Trưởng phòng lưu nháp, HR không có bước lưu nháp. Bộ lọc, danh sách và biểu đồ dùng cùng ba trạng thái này. Những nhận xét HR đã lưu từ phiên bản trước được giữ lại để tiếp tục hoàn tất.

## Trưởng phòng lập phiếu

1. Đăng xuất và đăng nhập `demo_manager` (hoặc dùng cửa sổ riêng để giữ phiên HR).
2. Vào **Đánh giá hội nhập** → **Thêm phiếu đánh giá** → chọn **Nguyễn An Khang (DEMO)**.
3. Điền các trường có dấu `*`, chọn mức hoàn thành từng tiêu chí và xếp loại chung.
4. Bấm **Lưu** để lưu nháp. Mở lại qua nút **Sửa** để tiếp tục.
5. Chọn đề xuất phù hợp, bấm **Lưu và gửi HR**. Phiếu được khóa sửa sau khi gửi.
6. Đăng nhập HR để xem phiếu và nhập **Kết luận** như các bước trên.

## Tạo dữ liệu trên môi trường development khác

Khởi động MySQL và API trước. Trong thư mục `api`, chạy PowerShell:

```powershell
$env:SEED_DEMO = "true"
npm.cmd run db:seed:evaluations
Remove-Item Env:SEED_DEMO
```

Script chỉ bổ sung bốn nhóm demo cùng hai tài khoản, không chạy lại bộ seed tổng. Chạy lại không tạo trùng hoặc khôi phục nội dung bạn đã sửa. Nếu gặp mã/tài khoản trùng với dữ liệu khác hoặc một nhóm bị xóa dở, script dừng và rollback phần ghi database của lần chạy đó. Không chạy trong production.
