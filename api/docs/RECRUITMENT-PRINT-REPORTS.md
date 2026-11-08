# In biểu mẫu và báo cáo kết quả tuyển dụng

## Thao tác

- **Kế hoạch tuyển dụng → Chi tiết → In kế hoạch tuyển dụng**: mẫu BM-TDNS-02, giấy A4 dọc. Gồm thông tin kế hoạch, mã/tên đề xuất, người phụ trách, mức lương, lịch tuyển dụng/nhận hồ sơ, tiêu chuẩn, mô tả công việc và phần ký.
- **Đề xuất Offer → Chi tiết → In đề xuất offer**: mẫu BM-TDNS-03 trong nguồn là **Thư mời nhận việc**, A4 dọc. Có thông tin nhận việc, hợp đồng, thời gian/lương thử việc, tỷ lệ lương, phụ cấp, KPI, quản lý, hồ sơ cần chuẩn bị và phần ký. Offer chưa được duyệt có dấu bản dự thảo. In không gửi thư hoặc đổi trạng thái.
- **Báo cáo & thống kê → In báo cáo kết quả tuyển dụng**: chọn kỳ nhận hồ sơ, loại báo cáo và phạm vi. Mẫu BC-TDNS-01 theo một kế hoạch; BC-TDNS-02 theo vị trí, cho phép chọn nhiều kế hoạch hoặc tổng hợp tất cả kế hoạch của vị trí. Hai mẫu dùng A4 ngang.
- **Xem trước / In → In / Lưu PDF** mở hộp thoại in của trình duyệt. Chọn máy in hoặc lưu PDF. Trang in có header, số biểu mẫu, tiêu đề, kỳ báo cáo, bảng số liệu và phần ký; không in thanh điều hướng hoặc nút thao tác của ứng dụng.

## Nguồn biểu mẫu

Google Docs `19XzqKcokH4AkKJFd5-MWPiI-h3FGXc9eX1S4vE5BIek`:

- Kế hoạch: tab `t.xvyig4njv5qe`.
- Offer: tab `t.dpb2n78ykozg`.
- Kết quả theo kế hoạch: tab `t.3kok6uwuser4`.
- Kết quả theo vị trí: tab `t.b5qnjsmu0tx0`.

## Giao diện báo cáo

Trang `/reports` đặt kỳ báo cáo và bốn chỉ số tổng hợp ở đầu. Có chọn nhanh tháng này, tháng trước, quý này; có thể nhập ngày riêng. Tab **Báo cáo tuyển dụng** chứa cấu hình và bảng kết quả, tab **Tổng quan dữ liệu** chứa phân bổ nguồn ứng viên và phòng ban. Chọn nhiều kế hoạch bằng checkbox; có chọn tất cả/bỏ chọn và số lượng đang chọn. Bỏ toàn bộ kế hoạch sẽ khóa nút in.

Bảng kết quả nhóm cột hồ sơ/phỏng vấn, cố định cột nguồn khi cuộn ngang, hiển thị tổng cuối bảng và thu gọn từng kế hoạch. Giá trị 0 trong phần chi tiết hiển thị dấu —; bản in vẫn dùng số 0. Nút in vẫn tạo các mẫu A4 hiện có.

## Cách tính báo cáo

Kỳ báo cáo chọn **nhóm ứng viên có ngày tiếp nhận trong khoảng ngày**, tính theo lịch Việt Nam. Các cột kết quả phản ánh dữ liệu hiện tại của nhóm đó; đây không phải bản dựng lại trạng thái lịch sử tại ngày cuối kỳ. Mỗi ứng viên tính một lần trên từng chỉ tiêu, dù có nhiều lịch, phiếu hoặc offer.

Liên kết kế hoạch ưu tiên `candidate.planId`; nếu chưa có thì qua `candidate.jobId → job.planId`, hoặc chuỗi JD có liên kết kế hoạch cũ. Không suy đoán liên kết ứng viên từ tên vị trí. Hồ sơ chưa liên kết được hiển thị số lượng riêng và không gộp vào các kế hoạch.

Các nguồn mặc định: LinkedIn, TopCV, Facebook, Website, HR. Website VCS gộp Website; Giới thiệu nội bộ gộp HR. Nguồn khác giữ riêng, thiếu nguồn dùng Chưa xác định. Các tuần là khoảng 7 ngày liên tiếp từ đầu kỳ, có tuần cuối ngắn nếu cần.

| Chỉ tiêu             | Cách ghi nhận                                                                                                                      |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Hồ sơ nhận được      | Ứng viên trong nhóm tiếp nhận của kế hoạch                                                                                         |
| Hồ sơ đạt yêu cầu    | Trạng thái đã qua sàng lọc hoặc có lịch hoàn thành, offer đã gửi, kế hoạch hội nhập                                                |
| Tham gia PV vòng 1/2 | Có lịch đã hoàn thành đúng vòng                                                                                                    |
| Đạt PV vòng 1/2      | Lịch hoàn thành gần nhất của vòng có ít nhất một phiếu đã gửi và tất cả phiếu đã gửi của lịch đề xuất tuyển; phiếu nháp không tính |
| Offer                | Có offer đã gửi; phê duyệt chưa gửi không tính                                                                                     |
| Tham gia thử việc    | Có kế hoạch hội nhập đã đến ngày bắt đầu                                                                                           |
| Làm chính thức       | Có quyết định chính thức đã đến ngày hiệu lực; không suy ra từ tiến độ hội nhập                                                    |

Chỉ tiêu tuyển lấy `plan.quantity`. Phần tổng hợp so sánh chỉ tiêu với số chính thức; các chỉ tiêu trung gian chưa có mục tiêu riêng để trống tỷ lệ kế hoạch. Chưa có mốc đóng tuyển thực tế thì không suy ra thời gian hoàn thành. Báo cáo nhiều kế hoạch giữ từng nhóm theo kế hoạch và cộng tổng cuối bảng.

## Quyền và dữ liệu

Sử dụng dữ liệu dashboard đã được API lọc theo quyền và phạm vi. Cần quyền xem đầy đủ các module nguồn để lập báo cáo; nếu thiếu, giao diện báo quyền còn thiếu và khóa nút in để tránh hiển thị số 0 sai. Chức năng in hồ sơ dùng quyền xem của module tương ứng. Nội dung đưa vào HTML được escape; iframe không cho chạy script. Không ghi database khi in.

Mã đề xuất trong kế hoạch mới/chỉnh sửa được server lấy từ bản ghi đề xuất và lưu `proposalCode`; dữ liệu nhập từ client không quyết định mã. Kế hoạch cũ dùng đề xuất trong dữ liệu được phép xem nếu chưa có snapshot. Không reset/migration/seed database.

## Kiểm thử

- Frontend `tests/recruitment-report.test.ts`: liên kết kế hoạch, ưu tiên liên kết trực tiếp, một vị trí nhiều kế hoạch, không đếm trùng, tuần, múi giờ, round mới nhất, phiếu nháp, offer chưa gửi, ngày hiệu lực, HTML escaping và khổ in.
- API `tests/recruitment-print.test.ts`: mã đề xuất/người phụ trách chuẩn và projection.
- API `tests/recruitment-print.spec.ts`: 7 bài trình duyệt với API giả lập, gồm desktop/mobile, gộp nhiều kế hoạch, lọc vị trí, cả bốn mẫu in, nút gọi in, kiểm tra kích thước PDF A4 thực tế, quyền thiếu, ngày sai, bộ lọc nhanh và chuyển tab tổng quan. Có kiểm tra cuộn bảng trên điện thoại và giữ lựa chọn kế hoạch khi chuyển tab. Không thay đổi database hoặc gửi email.

Chạy trình duyệt với frontend đang hoạt động:

```powershell
$env:E2E_BASE_URL='http://127.0.0.1:5173'
node node_modules/@playwright/test/cli.js test tests/recruitment-print.spec.ts
```
