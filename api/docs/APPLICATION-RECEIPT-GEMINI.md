# Email xác nhận CV và Gemini

## Email xác nhận nhận hồ sơ
Sau khi `/api/public/apply` commit hồ sơ và nhận quyền sở hữu file, API gửi email xác nhận đến email của ứng viên. Email có mã hồ sơ, vị trí và nêu rõ đây không phải thông báo trúng tuyển. Phản hồi 201 gồm `confirmationEmail: sent | failed | not_configured`. Lỗi SMTP không rollback hồ sơ và không yêu cầu ứng viên nộp lại CV. Thư đã thử gửi được lưu trong `mail_outbox` bởi dịch vụ mail hiện có. Không có worker tự thử lại, tránh gửi trùng.

Cấu hình server trong `api/.env`: SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, SMTP_FROM. Không đưa mật khẩu lên frontend/chat. Chưa kiểm thử phát thư thực tế.

## Gemini – trích xuất thông tin nghề nghiệp
Cấu hình `GEMINI_ENABLED=true`, `GEMINI_API_KEY`, `GEMINI_MODEL=gemini-2.5-flash` trong `api/.env`, khởi động lại API. Không đặt khóa trong frontend.

Chi tiết ứng viên → AI → Gemini: HR/Admin dán phần nghề nghiệp từ CV đã loại bỏ dữ liệu cá nhân/nhạy cảm, xác nhận quyền gửi đến Google và phí có thể phát sinh. Gemini trả học vấn, kỹ năng, kinh nghiệm, chứng chỉ và thông tin nghề nghiệp chưa được ghi rõ. Có kiểm tra schema, timeout 30 giây, giới hạn 3 lần/phút theo IP, kiểm tra phiên bản, lưu kết quả và audit. Không tự retry lời gọi có phí. Nội dung đầu vào không được lưu cùng kết quả.

API: GET `/api/ai/gemini/config`; POST `/api/candidates/:id/gemini-summary` với `{version,evidence,consent:true}`.

Không triển khai yêu cầu trong requirements về phân loại ứng viên Đạt/Không đạt, xếp hạng hoặc điểm phù hợp; không sử dụng tuổi/giới tính hay đặc điểm nhạy cảm để đánh giá. Kết quả chỉ phục vụ đọc thông tin; HR phải kiểm chứng và ra quyết định. Không đổi status hoặc fit của ứng viên.

Chưa có tự đọc PDF/DOC/DOCX, xử lý AI tự động sau upload, hàng đợi nền hay tự gửi CV ra ngoài. Việc gửi văn bản cần HR xác nhận. Mô hình có thể trả thông tin sai, cần kiểm tra bản gốc.

Kiểm thử provider dùng fetch mock, không gọi Google thật hoặc phát sinh phí. Cần xác minh quyền truy cập mô hình, quota, accuracy và chính sách xử lý dữ liệu trước khi bật production.
