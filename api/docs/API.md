# REST API — VCS Talent

API cùng origin dưới `/api`; session cookie `vcs_session` HttpOnly, SameSite=Lax, Secure trong production. Mutation phải có header `X-VCS-Request: 1`; Origin (nếu có) phải khớp APP_URL. Không lưu JWT trong localStorage.

| Method | Path                                                       | Nội dung                                       |
| ------ | ---------------------------------------------------------- | ---------------------------------------------- |
| GET    | /health                                                    | Kiểm tra MySQL                                 |
| POST   | /auth/login                                                | `{username,password}`                          |
| GET    | /auth/me                                                   | User và quyền hiện tại                         |
| POST   | /auth/logout                                               | Xóa cookie                                     |
| GET    | /dashboard                                                 | Dữ liệu theo quyền và phạm vi                  |
| GET    | /records/:module                                           | Danh sách                                      |
| POST   | /records/:module                                           | `{data,status?}`                               |
| PUT    | /records/:module/:id                                       | `{data,status?,version}`                       |
| DELETE | /records/:module/:id                                       | Xóa theo điều kiện nghiệp vụ; user chuyển khóa |
| POST   | /records/:module/:id/transition                            | `{action,reason?,version}`                     |
| GET    | /records/:module/:id/history                               | Lịch sử                                        |
| GET    | /records/:module/:id/mail?kind=interview\|offer\|rejection | Xem trước                                      |
| POST   | /records/:module/:id/mail                                  | `{kind}`; cần SMTP và trạng thái phù hợp       |
| POST   | /files                                                     | Multipart `file`, tối đa 10MB                  |
| GET    | /files/:id                                                 | Download có xác thực và kiểm tra phạm vi       |
| GET    | /notifications                                             | Thông báo của người dùng                       |
| POST   | /notifications/read                                        | Đánh dấu đã đọc                                |
| GET    | /roles                                                     | Admin: 5 vai trò                               |
| PUT    | /roles/:code                                               | Admin: `{name,description,active,permissions}` |
| GET    | /public/jobs                                               | Tin đang đăng, chưa hết hạn                    |
| POST   | /public/files                                              | Upload CV, trả `{id,token,name}`               |
| POST   | /public/apply                                              | `{jobId,data,fileToken,consent:true}`          |

Modules: proposals, plans, positions, jobDescriptions, jobs, candidates, interviews, evaluations, offers, employeeFiles, onboarding, documents, users.

Actions workflow: submit, withdraw, approve, reject, revision. Reject/revision cần lý do. PUT và transition dùng optimistic concurrency qua version, xung đột trả 409. API không nhận trực tiếp status cho module phê duyệt, chỉ chuyển trạng thái qua workflow.

Permission có 5 actions view/create/edit/delete/approve theo module. Role, phòng ban và trạng thái được kiểm tra ở backend. Thay đổi quyền có hiệu lực ngay ở request tiếp theo.

## Quyết định thiết kế dữ liệu

Bảng `records` dùng JSON cho payload từng module, metadata/index ở cột riêng. `users`, `roles`, `files`, `audit_logs`, `notifications`, `mail_outbox` là bảng riêng. JSON giúp nhanh chóng phản ánh các form khác nhau; quan hệ `candidateId`, `proposalId`, file được kiểm tra ở tầng API. Đây không phải ERD chuẩn hóa đầy đủ cho quy mô lớn; xem các giới hạn trong README.

Lịch sử demo không được giả lập thành thao tác đã thực hiện. Email demo chưa gửi; mẫu mail chỉ gửi qua SMTP cấu hình thật. Không có AI API hoặc inference trong bản hiện tại.

## Candidate response APIs

- POST `/public/interview-invitation`, `/public/interview-response`: [Interview workflow](INTERVIEW-WORKFLOW.md).
- POST `/public/offer-invitation`, `/public/offer-response`: [Offer workflow](OFFER-WORKFLOW.md).
- POST `/records/employeeFiles` and `/records/onboarding`: require an approved, sent offer with an accepted candidate response; `acceptedOfferId` is assigned by the server.

## Employee document APIs

HR request/upload/review endpoints and public token portal: [EMPLOYEE-DOCUMENTS-WORKFLOW.md](EMPLOYEE-DOCUMENTS-WORKFLOW.md). Multipart uploads support PDF/DOC/DOCX up to 10 MB; portal uploads use `X-VCS-Document-Token`.

## Onboarding handover API

POST `/records/onboarding/:id/handover`: versioned `enable|plan|deliver|receive` actions; HR/admin or scoped department manager with edit permission. See [HANDOVER-WORKFLOW.md](HANDOVER-WORKFLOW.md).

## Probation APIs

Onboarding `/probation/request|report|evaluate|hr-assess|decide` and public `/probation-report`, `/probation-report/submit`: see [PROBATION-WORKFLOW.md](PROBATION-WORKFLOW.md). HR assessment/decision and department evaluation have separate role guards and version checks. New decisions require a current independent HR assessment.
