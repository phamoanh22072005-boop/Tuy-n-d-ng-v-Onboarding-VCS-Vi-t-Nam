# Biểu mẫu đánh giá hội nhập theo tài liệu

Nguồn đối chiếu: Google Docs `19XzqKcokH4AkKJFd5-MWPiI-h3FGXc9eX1S4vE5BIek`, tab Trưởng phòng `t.81ciyqpa08ux`, HR `t.cotn925cay9d`, thông tin nhân sự `t.q90rty40sxw5`.

## Biểu mẫu hiện hành

Menu **Hội nhập nhân sự → Đánh giá hội nhập** (`/onboardingEvaluations`) mở danh sách đánh giá riêng. Có tìm kiếm nhân viên/kế hoạch, lọc bước xử lý, tình trạng đánh giá Trưởng phòng và HR; chọn nhân viên để mở biểu mẫu trực tiếp. Link đánh giá cũng có trên trang Kế hoạch hội nhập. Quyền xem lấy từ `onboarding.view`; quyền thao tác giữ `onboarding.edit` và vai trò Trưởng phòng/HR/Admin như API hiện có. Giám đốc chỉ xem; người phỏng vấn không có mục đánh giá hội nhập riêng.

Tại Kế hoạch hội nhập → Chi tiết → Đánh giá hội nhập (Trưởng phòng / HR):

- Thông tin nhân viên lấy từ ứng viên, offer đã đồng ý và kế hoạch: họ tên, ngày sinh, vị trí, đơn vị, thời gian/lương thử việc, quản lý trực tiếp. API chỉ trả các trường phục vụ biểu mẫu, kiểm tra quyền xem và phạm vi kế hoạch. Thông tin được lưu thành snapshot khi quản lý đánh giá.
- Trưởng phòng đánh giá 5 tiêu chí, hệ số cố định 1–3–2–2–2. Bốn tiêu chí đầu chọn Xuất sắc/Tốt/Trung bình; tiêu chí sáng kiến chọn Có/Không. Điểm mỗi tiêu chí 0–10; điểm trung bình = tổng (điểm × hệ số) / 10, làm tròn 2 chữ số. Tài liệu không quy định cách quy đổi nhãn thành điểm hoặc ngưỡng xếp loại, vì vậy người đánh giá nhập điểm và chọn xếp loại chung; hệ thống không tự suy diễn các ngưỡng này.
- Có các trường nhận xét riêng về chuyên môn, kỹ năng, thái độ/tác phong, năng lực nổi bật, ưu điểm, hạn chế, khả năng phát triển, hòa nhập, định hướng, hỗ trợ/đào tạo, đề xuất lương và ghi chú.
- Màn đánh giá có hai tab: **Đánh giá Trưởng phòng** và **Đánh giá Phòng nhân sự**. Tab đầu chứa báo cáo và nội dung phòng ban; tab thứ hai chứa biểu mẫu HR và quyết định. Chuyển tab giữ nguyên nội dung chưa lưu. Tab hỗ trợ bàn phím trái/phải, Home/End. Chế độ Xem hiển thị kết quả HR với các trường chỉ đọc.
- Biểu mẫu HR bám bố cục ảnh trong tab nguồn `t.cotn925cay9d` (bản đối chiếu: [hr-evaluation-reference.png](hr-evaluation-reference.png)): **1. Kết quả công việc**, **2. Đánh giá năng lực**, **3. Nhận xét của bộ phận Nhân sự**, **4. Đề xuất của bộ phận Nhân sự**. Lựa chọn hiển thị dạng ô vuông; mỗi nhóm chỉ chọn một phương án. Không đồng ý bắt buộc nêu lý do/nội dung khác biệt. Đề xuất gồm Ký hợp đồng chính thức / Gia hạn thử việc / Chấm dứt hợp đồng. Có dòng Trưởng phòng Nhân sự (Ký, ghi rõ họ tên) và người/thời gian ghi nhận khi đã lưu; ứng dụng không tạo chữ ký điện tử.
- Trưởng phòng lưu nháp được khi biểu mẫu chưa hoàn tất; Gửi HR yêu cầu đầy đủ nội dung và khóa đánh giá cùng bộ báo cáo của đợt đó ở cả giao diện và API. Danh sách dùng Xem / Sửa; Trưởng phòng chỉ còn Xem sau khi gửi. HR lưu đánh giá riêng, không sửa nội dung Trưởng phòng đã gửi. Quyết định vẫn theo đề xuất phòng ban như quy trình hiện có; đề xuất HR độc lập được lưu để đối chiếu. Gia hạn mở đợt báo cáo và đánh giá mới.
- Xuất CSV tương thích Excel gồm thông tin nhân viên, 5 tiêu chí, nhận xét, đánh giá HR và thông tin gia hạn/quyết định. CSV không phải biểu mẫu ký điện tử.

## Gia hạn

HR ghi căn cứ, ngày hiệu lực và ngày kết thúc gia hạn; ngày kết thúc phải sau ngày hiệu lực. Cần đánh giá phòng ban và HR còn hiệu lực, các điều kiện hồ sơ/bàn giao/hoạt động và ngày cuối thử việc như trước. Ngày hiệu lực không trước hôm nay hoặc hạn thử việc hiện hành.

Gia hạn giữ trạng thái Đang hội nhập, không tạo quyết định cuối. `probationExtensions` lưu người thực hiện, thời gian, căn cứ, hạn mới, đánh giá phòng ban và HR của đợt trước. Báo cáo cũ vẫn giữ nguyên; đợt tiếp theo cần báo cáo mới và không được đánh giá trước hạn gia hạn. Gửi lại yêu cầu báo cáo giữ nguyên hạn đã gia hạn. Chỉnh kế hoạch qua CRUD giữ lịch sử gia hạn và không cho giả dữ liệu quy trình.

## Tương thích và quyền

Đánh giá mới lưu `formVersion: 2`. API vẫn chấp nhận payload v1 cho tương thích; đánh giá/điểm v1 hiển thị và xuất theo thang cũ, không tự chuyển sang thang 10. Đánh giá v2 có metadata, điểm tổng và snapshot do server tạo; client không được giả các trường này. Quyết định cuối đã lưu tiếp tục khóa kết quả. Không migration/reset/seed database.

Thông tin nhân sự mới giữ các câu trả lời hiện có và 60 trường dữ liệu. Các câu có lựa chọn cố định nay dùng danh sách chọn và ô Khác; câu trả lời tự do cũ vẫn mở và lưu lại được. Chọn Khác phải ghi rõ nội dung. Tình trạng hôn nhân xuất hiện hai lần trong nguồn dùng chung một trường dữ liệu.

## Kiểm thử

- `tests/probation-template.test.ts`: trọng số, tính điểm, nhãn hợp lệ, lý do HR, ngày gia hạn, phân quyền, version, metadata server, lịch sử gia hạn, báo cáo mới và chặn đánh giá trước hạn, quyết định cuối, whitelist portal.
- `tests/probation-template-ui.spec.ts`: thao tác thật trên giao diện desktop/mobile với API giả lập; kiểm tra biểu mẫu, lý do HR bắt buộc, payload gia hạn và câu trả lời Khác. Không ghi database.
- `frontend/tests/probation-export.test.ts`: nội dung xuất và bảo vệ công thức CSV.
