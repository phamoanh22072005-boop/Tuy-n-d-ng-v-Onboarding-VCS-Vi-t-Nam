# Rà soát và sửa cấu trúc — 05/10/2026

## Phạm vi

Đã đọc và rà soát frontend, backend, shared domain, SQL, scripts, cấu hình chạy và tests. Giữ các chỉnh sửa có sẵn trong trang tuyển dụng, bộ chọn tùy chỉnh và kỹ năng; không thay thế giao diện người dùng bằng bản cũ. Không reset/reseed MySQL, không chạy migration, không xóa dữ liệu nghiệp vụ.

## Vấn đề và sửa đổi

| Vấn đề                                                     | Sửa đổi                                                                                     |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| App.tsx khoảng 94 KB chứa phần lớn sản phẩm                | Tách app/layout/config, UI dùng chung, pages/components/stores theo feature                 |
| api/index.ts khoảng 22 KB chứa toàn bộ API/nghiệp vụ    | Bootstrap riêng, app factory riêng, router/controller/service/repository/policy theo module |
| domain.ts chứa tất cả metadata, schema, quyền              | Tách types/constants/validation/policies; metadata từng module một file                     |
| Stylesheet lớn, khó xác định lớp override                  | Chia thành bảy nhóm CSS, giữ nguyên cascade                                                 |
| Kế thừa toàn bộ candidate data sang lịch/offer/đánh giá    | Chỉ kế thừa danh tính cần thiết và dùng giá trị gốc, không cho override danh tính           |
| Dữ liệu linked cũ có thể lộ CV/PII qua API/download        | Project API payload; chỉ candidates/documents có thể cấp quyền tải file theo record         |
| Người phỏng vấn được xem cả phòng ban                      | Lọc theo lịch gán email; kiểm tra cùng phạm vi khi tạo đánh giá                             |
| CRUD và audit ghi tách, có thể thành công một phần         | Transaction cho record/user mutation và audit; kiểm tra affectedRows/delete xung đột        |
| PUT thiếu version gây lỗi SQL                              | Validation version số nguyên dương trước mutation                                           |
| Tài khoản không tồn tại vẫn báo sửa/khóa thành công        | Kiểm tra tồn tại dưới khóa và trả 404                                                       |
| API cho phép client tự tuyên bố đã gửi email               | Chỉ endpoint SMTP được chuyển trạng thái Đã gửi thư mời                                     |
| Gửi mail đồng thời hoặc retry có thể trùng                 | Khóa record trong lúc gửi; chặn mail pending/sent có cùng record/subject                    |
| Token CV kiểm tra hết hạn ngoài transaction                | Kiểm tra thời hạn ngay ở UPDATE claim; khóa/kiểm tra job trong transaction                  |
| Public jobs trả metadata người tạo                         | Whitelist payload public; không trả ID user thật                                            |
| Ngày như 30/02 và số lượng/điểm lẻ được chấp nhận          | Calendar validation thực và integer validation                                              |
| Password bị trim trong schema                              | Bảo toàn password nguyên bản khi validate/create/update                                     |
| Dữ liệu store còn sau logout, request cũ ghi vào phiên mới | Reset dashboard ở đổi phiên, request version guard và remount layout theo user              |
| Lưu rồi gửi lỗi, retry có thể tạo thêm record              | Form lưu lại ID/version vừa tạo để lần retry dùng PUT                                       |
| API client luôn giả định JSON                              | Kiểm tra content type, typed ApiError, headers chuẩn                                        |
| Select tùy chỉnh thiếu label/phím chọn                     | Label/controls/listbox và Arrow/Home/End; loại bỏ dispatch change trùng                     |
| Kỹ năng ứng viên bị chọn sẵn theo vị trí                   | Không mặc định tự khai kỹ năng cho ứng viên                                                 |
| Hint tài khoản demo xuất hiện trong production bundle      | Hint chỉ render ở môi trường dev                                                            |
| Module permission không tồn tại vẫn có thể grant           | Kiểm tra module whitelist; quyền mặc định cũng từ chối module không tồn tại                 |
| API không tồn tại có thể rơi vào HTML SPA production       | API 404 JSON riêng, trước static fallback                                                   |
| Upload lỗi DB để lại file vừa ghi                          | Xóa file vừa upload khi INSERT metadata thất bại                                            |
| Thiếu quy chuẩn formatting/unused check                    | Prettier, EditorConfig, noUnusedLocals/noUnusedParameters, format/check scripts             |

## Kiểm thử

- 8 unit tests: workflow/RBAC, projection/inheritance, duplicate normalization, ngày/count, password, status.
- 5 Playwright tests: desktop/mobile và validation; approval/concurrency; PDF/public apply/token/duplicate/SMTP; tất cả HR screens/admin; regression privacy/scope/status/user updates/API 404.
- `typecheck`, build và npm audit được chạy lại sau tái cấu trúc.
- Test tạo/xóa record thử; test user tạo tài khoản thử rồi khóa, audit/upload thử được giữ lại. Không thay đổi hồ sơ demo có sẵn.

## Giới hạn còn lại

- CSDL JSON cần chuẩn hóa, migrations/FK riêng cho quy mô production; lượt này không thay đổi schema.
- SMTP chưa có distributed outbox worker/retry hoặc exactly-once. Khóa record hạn chế gửi đồng thời; vẫn cần reconciliation nếu SMTP gửi xong mà cập nhật DB thất bại. Mail pending có thể cần quản trị kiểm tra thủ công.
- Chưa thu hồi JWT khi đổi password/logout trên các thiết bị khác; cần session/token-version nếu triển khai production.
- Upload signature chưa thay quét malware/kiểm tra DOCX hoàn chỉnh; chưa dọn file mồ côi.
- Các bất đồng bộ độc lập trong một số page vẫn dùng useEffect trực tiếp; chưa áp dụng query cache/loading/error framework toàn dự án.
- Dynamic record payload còn `Data = Record<string, any>` để tương thích form metadata; nên dần thay bằng discriminated union module payload. Các DTO auth/API/dashboard đã tách; chưa tuyên bố loại bỏ toàn bộ any.
- Admin users chưa optimistic version, nhưng cập nhật thông tin/password/audit đã atomic.
- AI, role/permission CRUD tùy ý, tài khoản ứng viên, upload từng tài liệu checklist vẫn chưa được bổ sung.
- Bộ kỹ năng dự phòng của trang careers là nội dung gợi ý client, không phải tiêu chuẩn đã được HR xác nhận hoặc điểm AI. Cần quản lý nguồn/kỹ năng chính thức khi vận hành.

Đây là audit và refactor cho bản đầu, không phải chứng nhận security hoặc hoàn tất mọi nghiệp vụ production.
