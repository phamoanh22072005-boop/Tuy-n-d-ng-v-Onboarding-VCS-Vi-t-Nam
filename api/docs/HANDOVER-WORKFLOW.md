# Bàn giao tài khoản – thiết bị

## Cách sử dụng

1. HR/trưởng phòng tạo kế hoạch hội nhập sau khi ứng viên đồng ý offer được duyệt.
2. Mở chi tiết tại `/onboarding` → **Bàn giao tài khoản – thiết bị**.
3. Lập riêng hai nhóm **Thiết bị** và **Tài khoản làm việc**: mô tả nội dung, mã tài sản/serial hoặc email/định danh tài khoản, người phụ trách, người nhận và ghi chú. Có thể lập nội dung chuẩn bị trước khi hồ sơ đủ.
4. Khi hồ sơ nhân viên cùng ứng viên và cùng offer dùng checklist v2 đã được HR xác nhận đủ 8 nhóm tài liệu, chọn **Ghi nhận đã bàn giao**. Bước này ghi thời gian và người thao tác, chưa đồng nghĩa người nhận đã xác nhận.
5. Sau khi đối chiếu biên bản/email xác nhận, nhập căn cứ, tích xác nhận và chọn **Xác nhận đã nhận**. HR hoặc trưởng phòng có quyền ghi nhận thay người nhận. Đây không phải chữ ký điện tử hay thao tác trực tiếp của nhân viên.
6. Khi thiết bị được ghi nhận nhận, hoạt động **Nhận thiết bị** tự hoàn thành. Tiến độ bàn giao riêng là 0/50/100% cho hai nhóm.
7. Kế hoạch mới kết thúc qua quyết định HR theo [PROBATION-WORKFLOW.md](PROBATION-WORKFLOW.md), cần cả hai nhóm đã nhận, đủ 4 hoạt động và hồ sơ nhân viên vẫn được xác nhận đủ. Kết thúc hoạt động hội nhập không tự chuyển thành nhân viên chính thức hoặc quyết định đạt thử việc.

Mỗi nhóm là một bản ghi tổng hợp trong kế hoạch, không phải hệ thống quản lý tài sản với nhiều dòng serial hoặc danh mục ứng dụng độc lập.

## Quy tắc

- Từng nhóm: Chưa lập → Chờ bàn giao → Đã bàn giao – Chờ xác nhận nhận → Đã ghi nhận nhận bàn giao.
- Chỉ lập/sửa nội dung khi chưa bàn giao. Không cho sửa nội dung đã bàn giao, xác nhận trước khi giao, ghi nhận trùng hoặc xử lý khi kế hoạch đã kết thúc/chấm dứt/chưa đạt.
- Người phụ trách và người nhận là tên mô tả trách nhiệm; không tạo thêm role IT hay tự cấp quyền tài khoản ngoài ứng dụng.
- Chỉ HR/admin/trưởng phòng có quyền edit onboarding được thao tác. Trưởng phòng chỉ xử lý kế hoạch trong phòng ban của mình; interviewer/director không được ghi bàn giao.
- API kiểm tra offer đã đồng ý, hồ sơ đầy đủ khi giao và version mỗi lần ghi. Khóa theo ứng viên → kế hoạch; hồ sơ và offer cùng ứng viên cũng sử dụng khóa ứng viên.
- Link `handoverEmployeeFileId` do server ghi nhận khi bàn giao. Không cho xóa hồ sơ đang được kế hoạch tham chiếu hoặc kế hoạch đã phát sinh bàn giao; giữ lại lịch sử.
- API sửa kế hoạch thông thường không thể giả `handovers`, sửa link hồ sơ hoặc tự đánh dấu `task1`. Dữ liệu và tiến độ bàn giao được giữ khi cập nhật ghi chú/hoạt động khác.
- Audit lưu hành động lập/giao/nhận; HR và trưởng phòng cùng phòng ban có thông báo khi giao/nhận.

## Không lưu bí mật

Không nhập mật khẩu, OTP, khóa API hoặc mã phục hồi vào bất kỳ ô mô tả, ghi chú hay căn cứ nào. Chỉ ghi định danh và bàn giao thông tin khởi tạo qua kênh riêng an toàn. Schema không nhận trường `password` ngoài các trường được phép, nhưng không thể tự phát hiện mọi bí mật bị nhập vào ô văn bản. Chưa tích hợp tạo tài khoản, quản lý kho thiết bị, tự thu hồi quyền hoặc quản lý secret.

## Kế hoạch cũ / CSDL

Không reset dữ liệu, không thay schema. Kế hoạch mới lưu `handoverWorkflowVersion: 1`, hai nhóm trong JSON `handovers`. Kế hoạch cũ giữ checklist thủ công cho đến khi HR/trưởng phòng chọn **Chuyển sang quy trình bàn giao → Xác nhận chuyển quy trình**. Chuyển chỉ khi đang hội nhập và có offer đã đồng ý; giữ hoạt động khác nhưng đặt lại Nhận thiết bị. Checkbox cũ không được biến thành chứng từ bàn giao.

## API

`POST /api/records/onboarding/:id/handover`

| Action    | Payload bổ sung ngoài `action`, `version`                                              |
| --------- | -------------------------------------------------------------------------------------- |
| `enable`  | Chuyển kế hoạch cũ, không cần kind                                                     |
| `plan`    | `kind: equipment\|account`, `data: {description, reference, owner, recipient, notes?}` |
| `deliver` | `kind: equipment\|account`                                                             |
| `receive` | `kind: equipment\|account`, `receiptNote` bắt buộc, `confirmed: true`                  |

Trả record đã project; version tăng cùng giao dịch audit/thông báo. Input/lỗi điều kiện trả 400, thiếu quyền/phạm vi trả 403, xung đột hoặc thao tác trùng trả 409.

## Kiểm thử và phần còn lại

`tests/handover.test.ts`: schema, tiến độ, tách bàn giao/nhận, chặn giả checkbox. `tests/interview-workflow.spec.ts`: điều kiện hồ sơ, trình tự, phân quyền/phòng ban, xác nhận qua UI, version lỗi, giữ dữ liệu khi sửa, chặn xóa, hoàn tất hội nhập và chuyển kế hoạch cũ. SMTP kiểm thử cục bộ; không cấp tài khoản hoặc email ra ngoài.

Chưa có quy trình sửa sai/hoàn trả tài sản và thu hồi tài khoản sau bàn giao; không dùng ghi chú để thay đổi lịch sử đã nhận. Báo cáo/đánh giá/quyết định đã bổ sung theo tài liệu thử việc.

## Cập nhật tiếp theo

Báo cáo hội nhập, đánh giá cuối thử việc và quyết định đã bổ sung: [PROBATION-WORKFLOW.md](PROBATION-WORKFLOW.md). Kế hoạch mới không đổi trạng thái cuối bằng CRUD; cần quyết định sau đánh giá phòng ban.
