# Offer → Phản hồi nhận việc → Hội nhập

## Cách sử dụng

1. HR tổng hợp phỏng vấn và lưu kết luận **Phù hợp – Đề xuất tuyển dụng** còn hiệu lực.
2. Tạo offer với hợp đồng, lương Gross, thử việc, quản lý, ngày nhận việc và **Hạn phản hồi thư mời**. Hạn phản hồi cần có trước khi gửi thư; bản nháp cũ vẫn có thể lưu khi chưa nhập hạn.
3. HR gửi phê duyệt, giám đốc chấp nhận hoặc yêu cầu chỉnh sửa.
4. Trong chi tiết offer được chấp nhận, HR chọn **Thư mời nhận việc → Gửi email**. SMTP phải cấu hình; nếu gửi lỗi, không tạo liên kết hoạt động hay ghi nhận đã gửi.
5. Ứng viên mở `/offer-response#<token>` từ thư, xem điều kiện nhận việc, chọn **Đồng ý nhận việc** hoặc **Từ chối nhận việc**, ghi chú tùy chọn và tích xác nhận trước khi gửi.
6. HR nhận thông báo trong hệ thống. Danh sách offer có cột **Phản hồi nhận việc**; chi tiết có thời gian gửi, hạn, thời gian phản hồi và ghi chú.
7. Chỉ sau khi ứng viên đồng ý, HR mới tạo **Hồ sơ nhân viên** hoặc **Kế hoạch hội nhập** từ chi tiết offer hoặc module tương ứng. Backend kiểm tra điều kiện, không chỉ ẩn nút trên UI.

## Quy tắc và bảo vệ dữ liệu

- **Phê duyệt** và **phản hồi ứng viên** là hai trạng thái độc lập. `Được chấp nhận` vẫn là quyết định phê duyệt, không tự đồng nghĩa nhận việc.
- Phản hồi: Chưa gửi thư / Chờ phản hồi / Đồng ý nhận việc / Từ chối nhận việc / Hết hạn phản hồi.
- Hạn kết thúc lúc 23:59:59 ngày phản hồi theo giờ Việt Nam, không vượt quá 08:00 ngày nhận việc. Ngày sai lịch hoặc hạn đã qua không được gửi.
- Token ngẫu nhiên 256-bit, records chỉ lưu SHA-256, không lộ qua API danh sách/dashboard. Link dùng fragment, trang xóa fragment và không lưu vào browser storage. Nội dung email/outbox chứa liên kết để phát thư; không chia sẻ quyền truy cập outbox.
- API công khai chỉ trả thông tin cần cho offer; không trả email, CV, đánh giá nội bộ, ID ứng viên hoặc token hash. Phản hồi hợp lệ dùng một lần; link hết hạn/đã dùng trả 410, token sai định dạng trả 400. Endpoint có rate limit.
- Không gửi lại cùng offer. Mỗi ứng viên chỉ có một thư đang chờ còn hiệu lực hoặc một offer đã đồng ý. Nếu từ chối/hết hạn, HR có thể tạo offer mới và xin phê duyệt lại; nếu đã đồng ý thì không gửi thêm offer khác.
- Khóa giao dịch theo thứ tự ứng viên → offer giúp xử lý gửi và phản hồi đồng thời. Phản hồi tăng version, xóa token hash và tạo thông báo cùng giao dịch.
- Hồ sơ/hội nhập mới lưu `acceptedOfferId` do backend xác định; client không tự gán hoặc đổi liên kết này. Offer chỉ được duyệt chưa đủ điều kiện. Trường hợp từ chối/hết hạn cũng không đủ.
- Không reset dữ liệu hoặc tự đánh dấu offer mẫu đã đồng ý. Hồ sơ/hội nhập cũ không có `acceptedOfferId` vẫn được chỉnh sửa để tránh khóa dữ liệu có sẵn; quy tắc mới áp dụng khi tạo mới và khi sửa hồ sơ đã liên kết offer.

## API

| Method | Endpoint                       | Payload / kết quả                                                                              |
| ------ | ------------------------------ | ---------------------------------------------------------------------------------------------- |
| POST   | `/api/public/offer-invitation` | `{token}` → thông tin offer được phép công khai; `Cache-Control: no-store`                     |
| POST   | `/api/public/offer-response`   | `{token, answer: accepted\|declined, note?}`; ghi chú tối đa 2.000 ký tự                       |
| POST   | `/api/records/offers/:id/mail` | `{kind: "offer"}`; HR có quyền edit, offer được duyệt, kết luận HR còn hiệu lực và SMTP hợp lệ |
| POST   | `/api/records/employeeFiles`   | Chỉ tạo sau offer đã gửi và ứng viên đồng ý                                                    |
| POST   | `/api/records/onboarding`      | Cùng điều kiện trên; tự liên kết offer đã đồng ý                                               |

## Kiểm thử

- `tests/offer.test.ts`: múi giờ, giới hạn ngày nhận việc, ngày sai lịch, phân biệt phê duyệt/phản hồi, không lộ token/PII.
- `tests/interview-workflow.spec.ts`: từ phỏng vấn đến duyệt offer; SMTP lỗi, gửi trùng, preview riêng tư, từ chối, hết hạn, chặn nhiều lời mời đang hoạt động/đã đồng ý, thao tác nhận việc trên UI, chặn replay, thông báo HR và tạo/cập nhật hồ sơ hội nhập với liên kết do server xác định.
- SMTP thử chạy cục bộ, không gửi email ra Internet. Test chỉ xóa records tự tạo; audit/outbox/thông báo kiểm thử được giữ lại.

## Phần chưa triển khai

Nộp/kiểm tra/bổ sung hồ sơ đã triển khai: xem [EMPLOYEE-DOCUMENTS-WORKFLOW.md](EMPLOYEE-DOCUMENTS-WORKFLOW.md). Bàn giao xem [HANDOVER-WORKFLOW.md](HANDOVER-WORKFLOW.md). Báo cáo/đánh giá/quyết định đã bổ sung: [PROBATION-WORKFLOW.md](PROBATION-WORKFLOW.md). Chưa có xác nhận nhận việc thủ công qua điện thoại; SMTP/APP_URL công khai và HTTPS phải được cấu hình khi vận hành bên ngoài localhost.

## Cập nhật tiếp theo

Báo cáo hội nhập, đánh giá cuối thử việc và quyết định đã bổ sung: [PROBATION-WORKFLOW.md](PROBATION-WORKFLOW.md). Kế hoạch mới không đổi trạng thái cuối bằng CRUD; cần quyết định sau đánh giá phòng ban.
