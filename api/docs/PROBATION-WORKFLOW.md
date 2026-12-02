# Báo cáo hội nhập → Đánh giá cuối thử việc → Quyết định

**Cập nhật biểu mẫu:** Giao diện hiện dùng biểu mẫu v2 với 5 tiêu chí, hệ số 1–3–2–2–2, nhận xét chi tiết, HR đồng ý/không đồng ý và gia hạn thử việc. Xem [PROBATION-TEMPLATE-2026-10.md](PROBATION-TEMPLATE-2026-10.md). Mô tả 4 điểm 1–5 và giới hạn “chưa gia hạn” bên dưới áp dụng cho phiên bản v1 trước cập nhật này; dữ liệu v1 được giữ nguyên.

**Gửi phiếu v2:** Trưởng phòng được gửi phiếu đủ nội dung cho HR trước khi hoàn tất hồ sơ/bàn giao hoặc đến hạn thử việc; báo cáo tự nộp của nhân viên là tùy chọn. Gửi thành công khóa phiếu Trưởng phòng và báo cáo đợt này, kể cả khi mở lại hoặc gọi API lưu nháp/gửi lại. HR có thể kết luận phiếu v2 đã gửi. Các thao tác này không tự hoàn tất checklist và không ban hành quyết định; bước quyết định vẫn kiểm tra hồ sơ, bàn giao và ngày kết thúc thử việc.

Nguồn nghiệp vụ: `docs/workflow-diagrams/image6.png` từ Google Docs tab t.0. Sơ đồ phân biệt nhân viên báo cáo, phòng ban đánh giá và quyết định chính thức/chấm dứt. Bản triển khai phân công **trưởng phòng đánh giá phòng ban, HR đánh giá độc lập và ghi nhận quyết định**; admin có thể hỗ trợ. Đánh giá HR và cấu trúc 4 tiêu chí tái sử dụng là yêu cầu triển khai, không phải khẳng định các trường cụ thể có trong hình. Không tự suy ra thẩm quyền pháp lý từ sơ đồ.

## Cách sử dụng

1. Kế hoạch hội nhập mới tự dùng quy trình thử việc. HR vào `/onboarding`, mở chi tiết → **Báo cáo và đánh giá cuối thử việc**.
2. Chọn **Gửi yêu cầu báo cáo hội nhập → Xác nhận gửi yêu cầu báo cáo**. Email có URL `/probation-report#<token>`, hiệu lực 30 ngày. Gửi lại thay thế liên kết cũ sau SMTP thành công.
3. Nhân viên nhập kết quả công việc, khó khăn/vướng mắc và đề xuất hỗ trợ, tích xác nhận rồi gửi. Báo cáo đã gửi giữ trong lịch sử; có thể nộp bổ sung, không sửa/xóa báo cáo cũ. HR có thể ghi nhận hỗ trợ, nguồn được đánh dấu riêng, không giả thao tác của nhân viên.
4. Khi đến ngày kết thúc thử việc theo offer và hoàn tất hồ sơ/bàn giao/hoạt động, **trưởng phòng cùng phòng ban** nhập 4 điểm nguyên 1–5, điểm mạnh, nội dung cải thiện và đề xuất đạt/không đạt.
5. HR lưu **Đánh giá độc lập của HR** với cùng 4 tiêu chí (1–5), điểm mạnh, nội dung cải thiện và đề xuất đạt/không đạt; không ghi đè đánh giá phòng ban và không nhập KPI phòng ban. Sau đó nhập căn cứ quyết định và ngày hiệu lực, tích xác nhận. Quyết định vẫn phù hợp đề xuất phòng ban: **Đạt → Chính thức**, **Không đạt → Chấm dứt**. Đề xuất HR là nhận xét độc lập, không tự đổi kết quả; nếu thay đổi kết luận quyết định, cần phòng ban đánh giá lại trước.
6. Quyết định chính thức đưa kế hoạch sang **Kết thúc hội nhập**, chấm dứt sang **Chấm dứt hội nhập**. Cột **Kết quả thử việc** tách biệt trạng thái hoạt động. Nếu ngày hiệu lực trong tương lai, hiển thị **Chờ hiệu lực quyết định**, không coi đã chính thức ngay.
7. Sau quyết định, kế hoạch không nhận báo cáo/đánh giá/quyết định mới và không sửa/xóa. Nhân viên vẫn xem được kết quả quyết định tối thiểu qua link còn hạn.

## Điều kiện backend

- Offer được duyệt, đã gửi và ứng viên đồng ý; hồ sơ nhân viên cùng offer đủ 8 nhóm tài liệu đã được HR xác nhận; hai nhóm bàn giao đã nhận và 4 hoạt động hoàn tất.
- Đánh giá cuối kỳ không trước `probationEnd` trong offer (với 0 tháng thử việc dùng `startDate`), theo lịch Việt Nam. UI hiển thị ngày tham khảo `probationDueOn`; server luôn đọc ngày thực tế từ offer khi đánh giá/quyết định.
- Cần ít nhất một báo cáo. Báo cáo bổ sung làm đánh giá cũ mất hiệu lực; cần đánh giá lại trên toàn bộ báo cáo mới nhất. Điểm /20 chỉ hỗ trợ nhận xét, không tự chọn đạt/không đạt.
- Quyết định có lý do, xác nhận và ngày hiệu lực hợp lệ, không trước hôm nay hoặc ngày kết thúc thử việc. Mỗi ứng viên chỉ có một quyết định cuối, chặn quyết định ở kế hoạch thứ hai.
- Sửa kế hoạch qua API CRUD không thể giả báo cáo/đánh giá/quyết định, xóa token hoặc đổi trạng thái cuối của quy trình mới. Dữ liệu thử việc được server giữ lại khi cập nhật hoạt động/ghi chú khác.
- Tất cả writer khóa ứng viên → kế hoạch, kiểm tra version cho HR/trưởng phòng; portal gửi số báo cáo hiện tại để chặn replay/ghi đồng thời. Nộp báo cáo, audit/thông báo commit cùng giao dịch.
- HR/admin gửi link, ghi nhận báo cáo hỗ trợ, đánh giá HR và quyết định; trưởng phòng/admin đánh giá phòng ban. Trưởng phòng không được ghi đánh giá HR. Trưởng phòng chỉ có phạm vi phòng ban; interviewer/director không thể ghi kết quả. Quyền `onboarding.edit` cũng phải có.
- `probationHrAssessment` lưu riêng: 4 điểm, strengths/improvements/recommendation, tổng điểm và metadata do server tạo (`by`, `at`, `reportCount`, `departmentEvaluatedAt`, `departmentEvaluationVersion`). Đánh giá phòng ban mới gắn `version` bằng version kế hoạch sau lưu; đánh giá phòng ban cũ chưa có version dùng 0 và vẫn cần `at`. Báo cáo mới hoặc thay timestamp/version đánh giá phòng ban làm đánh giá HR lỗi thời; giữ nội dung để tham khảo nhưng chặn quyết định mới đến khi HR lưu lại. CRUD giữ nguyên assessment, projection nội bộ trả assessment; portal công khai không trả assessment. Payload giả metadata bị từ chối.
- Chỉ lưu kết luận trong kế hoạch, không tự tạo tài khoản người dùng, bản ghi bảng lương, hợp đồng lao động hoặc hồ sơ HRIS. “Nhân viên chính thức” ở đây là kết quả được ghi nhận, không phải chứng từ pháp lý tự sinh.

## Liên kết và quyền riêng tư

- Token ngẫu nhiên 256-bit, records chỉ giữ SHA-256; không trả hash qua records/dashboard. Fragment được xóa khỏi địa chỉ và không lưu vào browser storage. Outbox email có link để phát thư, cần hạn chế quyền truy cập.
- Token dùng nhiều lần trong hạn để gửi báo cáo bổ sung. Link đã thay thế/hết hạn trả 410; token sai định dạng trả 400; replay/xung đột báo cáo trả 409.
- Portal có rate limit 60 requests/15 phút/IP, tối đa 30 báo cáo/kế hoạch; giới hạn độ dài từng trường. Không nộp mật khẩu hoặc thông tin khách hàng nhạy cảm.
- Portal chỉ trả tên, vị trí, code, báo cáo và kết quả/ngày hiệu lực quyết định. Không lộ lương, email, CV, đánh giá nội bộ, lý do HR hoặc danh tính người đánh giá.
- Quyết định không gửi email tự động về kết quả; nhân viên xem trạng thái ở portal, HR/phòng ban có thông báo hệ thống. SMTP lỗi không thay token đang hoạt động.
- Audit lưu gửi yêu cầu, HR hỗ trợ báo cáo, các lần đánh giá và quyết định. Đánh giá mới nhất ở JSON; audit giữ toàn bộ nội dung đánh giá các lần trước. Nộp portal ghi nguồn/thời gian trong báo cáo và thông báo, không giả actor HR.

## Dữ liệu cũ

Không migration, không reset/seed. Kế hoạch mới dùng `probationWorkflowVersion: 1`. Kế hoạch cũ còn **Đang hội nhập** có offer đã đồng ý và đã dùng quy trình bàn giao được kích hoạt khi HR gửi yêu cầu báo cáo thành công. Kế hoạch cũ đã kết thúc không tự backfill thành đạt thử việc. Các kế hoạch thiếu marker vẫn giữ cách chỉnh trạng thái cũ cho tương thích; chỉ đọc cột kết quả thử việc khi thực sự có quyết định.

## API

`POST /api/records/onboarding/:id/probation/hr-assess`: HR/admin có quyền edit, `{version,data:{score0,score1,score2,score3,strengths,improvements,recommendation:pass|fail}}`. Cùng khóa, kiểm tra version, hồ sơ, bàn giao, hoạt động và ngày cuối thử việc; cần đánh giá phòng ban còn hiệu lực. Ghi audit `assess_probation_hr`. `/decide` yêu cầu assessment HR còn hiệu lực cho mọi quyết định mới. Quyết định lịch sử không có assessment HR vẫn hiển thị/kết luận như trước, không backfill hoặc mở lại.

| Method | Endpoint                                         | Quyền / payload                                                                                   |
| ------ | ------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| POST   | `/api/records/onboarding/:id/probation/request`  | HR/admin edit; `{version}`                                                                        |
| POST   | `/api/records/onboarding/:id/probation/report`   | HR/admin hỗ trợ; `{version,data:{results,difficulties?,proposals?},consent:true}`                 |
| POST   | `/api/records/onboarding/:id/probation/evaluate` | Trưởng phòng/admin; `{version,data:{score0..3,strengths,improvements,recommendation:pass\|fail}}` |
| POST   | `/api/records/onboarding/:id/probation/decide`   | HR/admin; `{version,data:{outcome:official\|terminated,reason,effectiveDate,confirmed:true}}`     |
| POST   | `/api/public/probation-report`                   | `{token}` → whitelist, no-store                                                                   |
| POST   | `/api/public/probation-report/submit`            | `{token,reportCount,data,consent:true}`                                                           |

## Kiểm thử

`tests/probation.test.ts`: schema, ngày Việt Nam, hiệu lực đánh giá/ngày quyết định và whitelist.

`tests/probation-hr.test.ts`: schema nghiêm ngặt, metadata giả, freshness theo báo cáo/timestamp/version, projection nội bộ và portal; mocked database/controller tests kiểm tra HR/admin, chặn trưởng phòng, quyền edit, version cũ, prerequisites, ngày offer, vô hiệu sau đánh giá lại/báo cáo mới, độc lập nhận xét HR và khóa sau quyết định.

`tests/probation-workflow.spec.ts`: SMTP giả cục bộ; portal báo cáo trên UI/mobile, replay, phân quyền/phòng ban, chặn đánh giá sớm, hồ sơ/hoạt động chưa đủ, đánh giá lỗi thời, ngày hiệu lực sai, giữ dữ liệu khi sửa, quyết định qua UI, chặn kết quả thứ hai và cả nhánh chính thức/chấm dứt. Test khởi tạo riêng prerequisites đã chấp nhận/bàn giao trong records tự tạo; không giả là đã kiểm thử toàn chuỗi thực tế. Chuỗi offer → hồ sơ → bàn giao được kiểm tra riêng trong `tests/interview-workflow.spec.ts`.

## Giới hạn còn lại

Chưa có gia hạn thử việc, chấm dứt sớm trước cuối kỳ, sửa/hủy quyết định đã ghi, xuất biên bản/chữ ký điện tử, quản lý hợp đồng/bảng lương, thu hồi tài sản/quyền truy cập, hoặc đồng bộ HRIS. Các trường điểm/đề xuất và thẩm quyền HR cần duyệt nghiệp vụ trước vận hành thực tế. SMTP, APP_URL công khai và HTTPS vẫn cần cấu hình.
