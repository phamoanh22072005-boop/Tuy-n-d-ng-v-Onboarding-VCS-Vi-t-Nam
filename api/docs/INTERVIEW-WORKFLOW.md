# Phỏng vấn → Đánh giá → Offer: phần đã triển khai

## Thao tác sử dụng

1. HR sàng lọc và chuyển ứng viên sang **Lên lịch phỏng vấn**.
2. Tạo lịch, thời gian, hạn phản hồi, người phỏng vấn và email. Lịch mới luôn là **Chưa gửi thư mời**.
3. Trong chi tiết lịch, chọn **Thư mời phỏng vấn → Gửi email**. Cần SMTP được cấu hình. Hệ thống tạo URL `/interview-response#<token>` trong nội dung thư.
4. Ứng viên mở liên kết và chọn **Xác nhận tham gia** hoặc **Không thể tham gia**, kèm ghi chú. Token dùng một lần, hết hạn trước hạn phản hồi hoặc thời gian phỏng vấn (lấy mốc sớm hơn). HR và người phỏng vấn nhận thông báo trong hệ thống.
5. HR cập nhật lịch thành **Đã hoàn thành** sau khi đã nhận xác nhận tham gia và thực hiện phỏng vấn. Không tự đánh dấu phỏng vấn hoàn thành chỉ vì ứng viên xác nhận.
6. Tạo phiếu đánh giá, chọn đúng ứng viên và **Lịch phỏng vấn đã hoàn thành**, nhập 15 điểm và nhận xét. Chuyển phiếu sang **Đã hoàn thành** để tham gia tổng hợp.
7. Trong hồ sơ ứng viên → tab **Đánh giá**, HR xem tổng hợp các phiếu hoàn thành, điểm trung bình /75 và lưu kết luận + nhận xét.
8. Chỉ kết luận **Phù hợp – Đề xuất tuyển dụng** còn hiệu lực mới cho phép tạo/gửi/phê duyệt offer. Phiếu thay đổi sau kết luận làm kết luận cũ mất hiệu lực, cần tổng hợp lại. Điểm không tự quyết định tuyển dụng.

## Bảo vệ nghiệp vụ

- Token ngẫu nhiên 256-bit, DB chỉ giữ SHA-256; không trả token qua API nội bộ, không đặt token trong query string.
- Trang phản hồi xóa fragment khỏi thanh địa chỉ sau khi lấy token; không lưu token ở browser storage. Reload cần mở lại liên kết gốc.
- Lịch hủy/từ chối/hết hạn không nhận phản hồi; phản hồi đã ghi không thể ghi lần hai.
- Lịch đã gửi không được đổi thông tin ngày/ứng viên/link/người phỏng vấn/hạn phản hồi; hủy và tạo lịch mới nếu đổi.
- Phiếu đánh giá liên kết lịch đúng ứng viên, đúng người được phân công (với interviewer). Backend kiểm tra, không chỉ UI.
- HR tổng hợp dưới khóa ứng viên, kiểm tra version. Các ghi phiếu và offer cũng khóa ứng viên để tránh kết luận dựa trên dữ liệu thay đổi đồng thời.
- Không cho đổi/xóa phiếu khi offer đang chờ duyệt hoặc đã được chấp nhận. Không cho sửa kết luận ở giai đoạn này.
- Không backfill phiếu/offer demo thành kết quả phỏng vấn thật. Offer cũ muốn gửi/phê duyệt tiếp cũng phải có kết luận đúng điều kiện.
- Lịch mới không được tạo bằng trạng thái hoàn thành/đã gửi. SMTP lỗi không tạo liên kết hoạt động hoặc trạng thái đã gửi.

## API bổ sung

| Method | Endpoint                                 | Quyền/nội dung                                                     |
| ------ | ---------------------------------------- | ------------------------------------------------------------------ |
| GET    | `/api/candidates/:id/interview-summary`  | Quyền xem ứng viên + đánh giá; interviewer chỉ thấy phiếu của mình |
| POST   | `/api/candidates/:id/interview-decision` | HR/admin có quyền edit; `{version,result,notes}`                   |
| POST   | `/api/public/interview-invitation`       | `{token}`; chỉ trả thông tin lịch tối thiểu                        |
| POST   | `/api/public/interview-response`         | `{token,answer:accepted\|declined,note?}`                          |

## Kiểm thử

`tests/interview-workflow.spec.ts` mở SMTP giả cục bộ và app thử trên port ngẫu nhiên: kiểm tra gửi thật vào SMTP thử, nhận token, phản hồi qua giao diện, chặn replay, nhánh từ chối, hoàn thành lịch, phiếu đánh giá, tổng hợp, kết luận lỗi thời và offer HR→giám đốc. Không gửi email ra Internet. Test dùng MySQL demo và xóa các record do chính nó tạo; audit/outbox thử được giữ lại.

## Phạm vi còn lại

- Phản hồi nhận việc đã bổ sung: xem [OFFER-WORKFLOW.md](OFFER-WORKFLOW.md). Nộp/kiểm tra/bổ sung hồ sơ xem [EMPLOYEE-DOCUMENTS-WORKFLOW.md](EMPLOYEE-DOCUMENTS-WORKFLOW.md). Đánh giá cuối thử việc xem [PROBATION-WORKFLOW.md](PROBATION-WORKFLOW.md).
- Chưa có nhánh HR nhập xác nhận qua điện thoại/email ngoài hệ thống. Liên kết xác nhận là cách ghi nhận chính ở bản này.
- Chưa có mẫu thông báo email riêng sau khi ứng viên xác nhận cho người phỏng vấn (đã có thông báo hệ thống và tùy chọn CC thư mời).
- Nguồn SMTP, địa chỉ APP_URL và HTTPS cần cấu hình khi vận hành; localhost không thể dùng làm liên kết cho ứng viên bên ngoài máy này.
- CSDL vẫn `records + JSON`; không thay schema hoặc reset dữ liệu hiện có.

## Cập nhật tiếp theo

Báo cáo hội nhập, đánh giá cuối thử việc và quyết định đã bổ sung: [PROBATION-WORKFLOW.md](PROBATION-WORKFLOW.md). Kế hoạch mới không đổi trạng thái cuối bằng CRUD; cần quyết định sau đánh giá phòng ban.
