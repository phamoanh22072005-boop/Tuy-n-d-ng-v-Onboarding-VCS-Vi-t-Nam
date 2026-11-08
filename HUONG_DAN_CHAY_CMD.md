# Chạy dự án bằng file CMD (Windows)

Bấm đúp `CAI_MOI_TRUONG_VA_CHAY.cmd` ở thư mục gốc dự án.

- Nếu thiếu Node.js hoặc Docker Desktop, file gọi winget để cài. Windows có thể yêu cầu quyền Admin. Sau khi cài, chạy lại CMD để cập nhật PATH; Docker có thể cần hoàn tất thiết lập WSL hoặc khởi động lại Windows.
- Mở Docker Desktop trước khi chạy nếu Docker chưa hoạt động.
- Cài thư viện bằng npm ci khi thư mục node_modules chưa được thiết lập.
- Tạo api/.env từ mẫu nếu chưa có, sinh JWT_SECRET ngẫu nhiên; giữ nguyên .env hiện có.
- Khởi động MySQL Docker. Chỉ init/seed khi database hoàn toàn trống; không xóa hoặc seed đè dữ liệu hiện có.
- Chạy backend/frontend nền, kiểm tra API và giao diện; không khởi chạy thêm nếu cổng đã được sử dụng.

Truy cập http://127.0.0.1:3000 sau khi thấy READY. Nhật ký nằm trong api/frontend: dev-stdout.log và dev-stderr.log.

Cần Internet ở lần cài đầu và để tải image MySQL. Nếu thiếu winget, cài App Installer từ Microsoft Store.

SMTP và Gemini API key phải được cấu hình riêng trong api/.env, không thể tự cài thông tin tài khoản. Đây là môi trường development, không phải bản triển khai production.

Đã kiểm tra cú pháp các helper và đường chạy với dịch vụ/database hiện có. Chưa kiểm thử cài mới Node/Docker trên máy Windows sạch.
