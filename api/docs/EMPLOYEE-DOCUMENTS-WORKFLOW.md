# Hồ sơ nhân viên → Kiểm tra → Bổ sung

## Thao tác

1. Sau khi ứng viên đồng ý offer đã được duyệt, HR tạo **Hồ sơ nhân viên mới**.
2. Mở chi tiết hồ sơ tại `/employeeFiles`. Checklist hiện tại (v2) có 8 nhóm: Bản sao CCCD, Sơ yếu lý lịch, Giấy khám sức khỏe, Bằng cấp/chứng chỉ, Bảo hiểm xã hội, Hợp đồng thử việc, Hợp đồng bảo mật thông tin, Hợp đồng lao động.
3. Chọn **Gửi yêu cầu nộp / bổ sung hồ sơ → Xác nhận gửi yêu cầu**. SMTP phải được cấu hình. Email có liên kết `/employee-documents#<token>` hiệu lực 14 ngày; gửi lại sẽ thay thế liên kết cũ sau khi gửi thành công.
4. Nhân viên mở liên kết, nộp file cho từng nhóm. Trang hiển thị trạng thái kiểm tra và nhận xét bổ sung. Dùng **Cập nhật kết quả kiểm tra** để lấy kết quả mới từ HR.
5. HR tải file để xem nội dung rồi chọn **Xác nhận** hoặc nhập lý do và **Yêu cầu bổ sung**. HR có thể tải file thay nhân viên trong trường hợp hỗ trợ nhận hồ sơ.
6. File nộp lại chuyển sang **Chờ kiểm tra**, tăng số lần nộp, không giữ kết quả xác nhận cũ. Tài liệu đã xác nhận không thể bị thay thế cho đến khi HR mở yêu cầu bổ sung.
7. Checklist v2 cần đủ 8 tài liệu đã xác nhận mới đạt 100% và **Đã đủ hồ sơ**. Nếu yêu cầu bổ sung một tài liệu đã xác nhận, tiến độ giảm tương ứng. Hồ sơ đã đủ không đồng nghĩa kết thúc thử việc hoặc trở thành nhân viên chính thức.

## Trạng thái

- Từng tài liệu: Chưa nộp → Chờ kiểm tra → Đã xác nhận hoặc Yêu cầu bổ sung → Nộp lại → Chờ kiểm tra.
- Toàn hồ sơ: Chưa đủ hồ sơ / Chờ kiểm tra hồ sơ / Yêu cầu bổ sung / Đã đủ hồ sơ.
- Tiến độ tính theo tài liệu đã được HR xác nhận, mỗi nhóm 12,5% với checklist v2 (hiển thị tổng phần trăm làm tròn). Checkbox/status client không thể tự xác nhận tài liệu ở quy trình mới.

## Bảo vệ dữ liệu

- Token ngẫu nhiên 256-bit, records chỉ lưu SHA-256. API nội bộ không trả token hash. Token fragment được xóa khỏi thanh địa chỉ và không lưu trong browser storage.
- Khác với phản hồi offer dùng một lần, token hồ sơ được dùng nhiều lần trong 14 ngày để nộp/bổ sung 8 tài liệu với checklist v2. Người giữ liên kết có thể xem trạng thái và nộp file; không chia sẻ liên kết. HR có thể gửi lại để thay thế token bị lộ/hết hạn.
- Token upload truyền qua header `X-VCS-Document-Token`, không qua query string. Rate limit riêng 60 request/15 phút/IP, giới hạn 10 MB/file và 1 file/request.
- PDF, DOC, DOCX được kiểm tra phần đầu nội dung và phần mở rộng. Đây **không phải** quét virus hoặc kiểm chứng toàn bộ cấu trúc file; cần giải pháp antivirus/quarantine và chính sách lưu trữ khi triển khai thực tế.
- Người dùng không đăng nhập không được tải file. File nhân viên gắn hồ sơ chỉ HR/admin có quyền được tải; người phỏng vấn/trưởng phòng không được truy cập file cá nhân này. Download có `Cache-Control: private, no-store`.
- API portal có whitelist: không trả email, lương, CV, ID ứng viên, file ID, danh tính người kiểm tra hay token hash. Portal chỉ hiển thị tên tài liệu và kết quả/ghi chú cần cho nhân viên.
- Gửi yêu cầu, nộp và kiểm tra đều kiểm tra offer đã được ứng viên đồng ý. Khóa theo ứng viên → hồ sơ để tránh ghi đè đồng thời; HR gửi record version, portal gửi số lần nộp kế tiếp của từng tài liệu. Xung đột trả 409.
- Upload lỗi trước khi commit được dọn file vừa tải. Thông báo HR và gắn file vào hồ sơ cùng giao dịch MySQL. Nộp qua portal không giả mạo một tài khoản HR trong audit; thời gian/số lần nộp lưu trong tài liệu và HR có thông báo hệ thống.
- HR gửi yêu cầu và kiểm tra được ghi audit. SMTP lỗi giữ kết quả lỗi trong outbox nhưng không thay đổi token đang hoạt động.
- File bị thay thế được giữ trong kho hiện tại, không tự xóa tài liệu cũ. Chính sách lưu giữ/xóa và truy vết đầy đủ mọi phiên bản tài liệu cần bổ sung trước production.

## Hồ sơ cũ và CSDL

Không đổi schema, không reset/seed dữ liệu. Hồ sơ cũ không có `documentWorkflowVersion` vẫn giữ checklist thủ công. Nếu chuyển, HR cần offer đã đồng ý và gửi yêu cầu nộp hồ sơ thành công; checklist cũ không được tự chuyển thành file đã xác nhận. Hồ sơ mới dùng `documentWorkflowVersion: 1`, dữ liệu tài liệu trong JSON `employeeDocuments`, liên kết `acceptedOfferId` do server xác định.

Hồ sơ mới dùng `documentChecklistVersion: 2`. Hồ sơ thiếu phiên bản checklist giữ 4 nhóm cũ cho đến khi HR gửi lại yêu cầu thành công; khi đó chuyển sang 8 nhóm, giữ tài liệu cũ làm lịch sử và không tự xác nhận nhóm mới. Bàn giao yêu cầu đủ 8 nhóm của checklist v2.

## API

| Method | Endpoint                                                 | Nội dung                                                                              |
| ------ | -------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| POST   | `/api/records/employeeFiles/:id/document-request`        | HR/admin + edit; `{version}`; gửi email, cấp/thay thế token                           |
| POST   | `/api/records/employeeFiles/:id/documents/:index/upload` | HR/admin + edit; multipart `file`, `version` của hồ sơ                                |
| POST   | `/api/records/employeeFiles/:id/documents/:index/review` | HR/admin + edit; `{version,status:approved\|revision,note?}`; revision bắt buộc lý do |
| POST   | `/api/public/employee-documents`                         | `{token}`; whitelist trạng thái/tài liệu                                              |
| POST   | `/api/public/employee-documents/:index/upload`           | Header token; multipart `file`, `version` = số lần nộp hiện tại + 1                   |

Checklist v2 dùng index 4–11; index 0–3 dành cho checklist cũ, không đổi nhãn hay tái sử dụng. Lấy index từ `employeeDocumentSlots(data)` hoặc `documents[].index` trong phản hồi portal. Link sai/hết hạn/thay thế trả 410; định dạng token/file/input sai trả 400. File đã xác nhận hoặc version lỗi trả 409.

## Kiểm thử

`tests/employee-documents.test.ts` kiểm tra tiến độ, checkbox giả và whitelist. `tests/interview-workflow.spec.ts` kiểm tra toàn chuỗi phỏng vấn → offer → hồ sơ, SMTP lỗi, portal upload thật, file sai nội dung, phân quyền tải file, version lỗi, yêu cầu bổ sung, nộp lại, xác nhận đủ hồ sơ, sửa ghi chú giữ dữ liệu/token, thay thế/hết hạn link, audit/thông báo và giao diện mobile. SMTP chỉ chạy cục bộ; test xóa records/file tự tạo, không thay dữ liệu mẫu hiện có.

## Chưa triển khai

Bàn giao tài khoản/thiết bị đã bổ sung: [HANDOVER-WORKFLOW.md](HANDOVER-WORKFLOW.md). Báo cáo/đánh giá/quyết định đã bổ sung theo [PROBATION-WORKFLOW.md](PROBATION-WORKFLOW.md). Chưa tự gửi email mỗi lần HR kiểm tra; nhân viên xem kết quả trên portal, HR có thể gửi yêu cầu bổ sung qua nút gửi email.

## Cập nhật tiếp theo

Báo cáo hội nhập, đánh giá cuối thử việc và quyết định đã bổ sung: [PROBATION-WORKFLOW.md](PROBATION-WORKFLOW.md). Kế hoạch mới không đổi trạng thái cuối bằng CRUD; cần quyết định sau đánh giá phòng ban.
