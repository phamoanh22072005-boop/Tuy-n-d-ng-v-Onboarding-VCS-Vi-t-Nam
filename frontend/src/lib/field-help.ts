export interface HelpField {
  key?: string;
  label?: string;
  type?: string;
  readOnly?: boolean;
  required?: boolean;
  min?: number;
  max?: number;
  ref?: string;
}
const explanations: Record<string, string> = {
  name: "Nhập tên đầy đủ, không viết tắt, để dễ nhận biết và tìm lại thông tin.",
  username:
    "Nhập tên tài khoản do người quản trị cung cấp; đây không phải họ tên của bạn.",
  password: "Nhập mật khẩu tài khoản. Không chia sẻ mật khẩu cho người khác.",
  department: "Chọn phòng ban liên quan đến hồ sơ hoặc vị trí đang tuyển.",
  position: "Tên công việc cần tuyển, ví dụ: Nhân viên kế toán.",
  positionId: "Chọn vị trí đã có trong danh sách. Phòng ban sẽ được lấy theo vị trí này.",
  proposalId:
    "Chọn đề xuất đã được duyệt để lập kế hoạch; thông tin liên quan sẽ được điền tự động.",
  planId: "Chọn kế hoạch tuyển dụng mà hồ sơ này thuộc về.",
  candidateId:
    "Chọn đúng ứng viên hoặc nhân viên mới để tránh gắn thông tin vào nhầm hồ sơ.",
  interviewId: "Chọn buổi phỏng vấn của ứng viên đang đánh giá.",
  jobDescriptionId:
    "JD/JS đang sử dụng được lấy tự động theo vị trí tuyển dụng; kiểm tra nội dung tin trước khi lưu.",
  salaryMin:
    "Nhập mức lương thấp nhất bằng đồng Việt Nam, ví dụ: 10000000 (10 triệu đồng).",
  salaryMax:
    "Nhập mức lương cao nhất bằng đồng Việt Nam; không được nhỏ hơn mức lương thấp nhất.",
  phone: "Nhập số điện thoại có thể liên hệ, ví dụ: 0912345678.",
  email:
    "Nhập địa chỉ email còn sử dụng, ví dụ: ten@congty.vn. Kiểm tra kỹ để tránh gửi thư nhầm.",
  birthDate: "Chọn ngày, tháng và năm sinh đúng theo giấy tờ cá nhân.",
  address: "Nhập nơi ở hiện tại, gồm số nhà/đường, phường/xã và tỉnh/thành phố.",
  school: "Nhập tên trường đã hoặc đang theo học.",
  specialty: "Nhập ngành đã học, ví dụ: Kế toán hoặc Công nghệ thông tin.",
  skills:
    "Liệt kê các kỹ năng và ngăn cách bằng dấu phẩy, ví dụ: Excel, giao tiếp, tiếng Anh.",
  source:
    "Chọn nơi nhận được hồ sơ, ví dụ: website, trang tuyển dụng hoặc người giới thiệu.",
  fit: "Nhập mức phù hợp từ 0 đến 100%. Đây là đánh giá tham khảo, không phải quyết định tuyển dụng.",
  owner: "Chọn người theo dõi và chịu trách nhiệm chính cho kế hoạch.",
  manager:
    "Nhập tên người quản lý hoặc người hướng dẫn nhân viên mới trong những ngày đầu.",
  interviewer: "Chọn người trực tiếp phỏng vấn ứng viên.",
  interviewerEmail:
    "Email được lấy theo người phỏng vấn đã chọn; kiểm tra trước khi gửi lời mời.",
  method: "Nội bộ: tìm người trong công ty. Bên ngoài: tìm ứng viên ngoài công ty.",
  executionPeriod: "Ghi khoảng thời gian triển khai, ví dụ: Tháng 10–11/2026.",
  status:
    "Chọn tình trạng hiện tại của hồ sơ. Trạng thái không thay thế bước gửi hoặc phê duyệt.",
  role: "Chọn nhóm quyền phù hợp với công việc; nhóm quyền quyết định tài khoản được xem và làm gì.",
  code: "Nhập mã bằng chữ IN HOA, số hoặc dấu gạch dưới, ví dụ: HR_SUPPORT.",
  active: "Bật để cho phép sử dụng. Tắt để tạm ngừng sử dụng mà không xóa thông tin.",
  weight:
    "Mức quan trọng của công việc trong đánh giá. Tổng trọng số của tất cả công việc phải bằng 100%.",
  completion: "Nhập tỷ lệ hoàn thành từ 0 đến 100%; 100% nghĩa là đã đạt đủ chỉ tiêu.",
  task: "Mô tả công việc cụ thể cần thực hiện, ví dụ: Hoàn thành báo cáo tuần.",
  target: "Ghi kết quả cần đạt và cách đo, ví dụ: Xử lý 20 hồ sơ trong tuần.",
  result: "Ghi kết quả thực tế đã đạt được, kèm số liệu hoặc ví dụ nếu có.",
  results: "Tóm tắt công việc đã làm và kết quả đạt được; nêu ví dụ hoặc số liệu cụ thể.",
  difficulties:
    "Nêu việc đang gặp khó khăn và nguyên nhân. Có thể để trống nếu không có.",
  proposals: "Nêu hỗ trợ bạn cần, ví dụ: được hướng dẫn thêm hoặc cấp công cụ làm việc.",
  strengths: "Nêu điểm làm tốt và ví dụ thực tế để giải thích đánh giá.",
  improvements: "Nêu nội dung cần cải thiện và hướng hỗ trợ hoặc khắc phục.",
  recommendation:
    "Chọn đề xuất của phòng ban. Đây chưa phải quyết định cuối cùng của người có thẩm quyền.",
  notes:
    "Ghi thông tin bổ sung giúp người đọc hiểu hồ sơ; tránh ghi mật khẩu hoặc dữ liệu không cần thiết.",
  description:
    "Mô tả ngắn gọn mục đích, nội dung và những điều người thực hiện cần biết.",
};
export function fieldHelp(field: HelpField): string {
  const key = (field.key || "").split(".").at(-1) || "";
  const label = field.label || "thông tin này";
  const normalized = label.toLocaleLowerCase("vi");
  if (/mã role|mã vai trò/.test(normalized)) return explanations.code;
  if (/tên role|tên vai trò/.test(normalized))
    return "Đặt tên dễ hiểu cho nhóm quyền, ví dụ: Nhân sự hỗ trợ tuyển dụng.";
  if (/jd\/js/.test(normalized))
    return "Chọn bản mô tả công việc: nội dung công việc và yêu cầu đối với ứng viên. Công cụ dùng bản này làm căn cứ đối chiếu.";
  if (/trạng thái/.test(normalized)) return explanations.status;
  if (/kỹ năng khác/.test(normalized))
    return "Nhập một kỹ năng bạn có, ví dụ: Excel; bấm Thêm hoặc Enter để đưa vào danh sách.";
  if (/từ ngày/.test(normalized))
    return "Chọn ngày bắt đầu khoảng báo cáo; chỉ tính hồ sơ được tạo từ ngày này.";
  if (/đến ngày/.test(normalized))
    return "Chọn ngày kết thúc khoảng báo cáo, không sớm hơn ngày bắt đầu.";
  if (/phê duyệt|approve/.test(normalized) && field.type === "checkbox")
    return "Bật để cho phép duyệt hoặc yêu cầu sửa hồ sơ. Tài khoản cần có quyền Xem và đúng vai trò phê duyệt.";
  if (field.readOnly)
    return "Thông tin được hệ thống điền tự động từ hồ sơ liên quan; bạn không cần nhập hoặc sửa ô này.";
  if (/^score\d+$/.test(key))
    return "Chọn điểm nguyên từ 1 đến 5: 1 = chưa đáp ứng, 3 = đáp ứng yêu cầu, 5 = xuất sắc. Chấm theo kết quả thực tế.";
  if (/^owner\d+$/.test(key))
    return "Nhập tên người phụ trách hướng dẫn hoặc thực hiện hoạt động này.";
  if (/^time\d+$/.test(key)) return "Ghi giờ thực hiện, ví dụ: 08:30–09:00.";
  if (/^place\d+$/.test(key))
    return "Ghi nơi thực hiện, ví dụ: Phòng họp tầng 2 hoặc họp trực tuyến.";
  if (/^required\d+$/.test(key))
    return "Đánh dấu nếu hoạt động này bắt buộc hoàn thành trước khi kết thúc hội nhập.";
  if (field.type === "file" && /cv|hồ sơ ứng tuyển/i.test(label))
    return "CV là bản tóm tắt học vấn, kinh nghiệm và kỹ năng. Chọn tệp PDF, DOC hoặc DOCX, tối đa 10 MB.";
  if (field.type === "file")
    return "Chọn tệp từ thiết bị. Kiểm tra đúng tài liệu trước khi tải lên và tuân theo định dạng, dung lượng ghi tại ô này.";
  if (explanations[key]) return explanations[key];
  if (field.type === "email") return explanations.email;
  if (field.type === "password") return explanations.password;
  if (field.type === "checkbox")
    return "Đánh dấu để chọn hoặc xác nhận nội dung bên cạnh; bỏ dấu nếu chưa đúng hoặc chưa hoàn thành.";
  if (field.type === "date" || field.type === "datetime-local")
    return `Chọn ${label.toLowerCase()} trên lịch${field.type === "datetime-local" ? " và giờ thực hiện theo giờ Việt Nam" : ""}. Kiểm tra đúng ngày, tháng, năm trước khi lưu.`;
  if (field.type === "number")
    return `Nhập giá trị bằng số${field.min !== undefined ? `, từ ${field.min}` : ""}${field.max !== undefined ? ` đến ${field.max}` : ""}; dùng đơn vị ghi trong tên ô.`;
  if (field.type === "select" || field.ref)
    return `Mở danh sách và chọn ${label.toLowerCase()} phù hợp. Nếu chưa có mục cần chọn, liên hệ người quản trị hoặc người phụ trách.`;
  if (/tìm|search/i.test(label))
    return "Nhập từ khóa để tìm thông tin; xóa từ khóa để xem lại toàn bộ danh sách được phép truy cập.";
  if (field.type === "textarea")
    return `Viết ${label.toLowerCase()} bằng câu ngắn, dễ hiểu; nêu ví dụ hoặc thông tin cụ thể nếu có.`;
  return `Nhập ${label.toLowerCase()} đúng với hồ sơ thực tế.${field.required ? " Đây là thông tin bắt buộc." : ""}`;
}
export function shouldShowFieldHelp(field: HelpField): boolean {
  const key = (field.key || "").split(".").at(-1) || "";
  if (field.type === "select" || field.type === "checkbox" || field.ref || /^score\d+$/.test(key)) return false;
  if (/tìm|search|lọc/i.test(field.label || "")) return false;
  if (
    [
      "username",
      "password",
      "name",
      "phone",
      "email",
      "birthDate",
      "gender",
      "address",
      "school",
      "specialty",
      "department",
      "position",
      "active",
      "status",
    ].includes(key)
  )
    return false;
  if (field.readOnly) return true;
  if (["file", "textarea", "number"].includes(field.type || "")) return true;
  return (
    [
      "salaryMin",
      "salaryMax",
      "skills",
      "fit",
      "code",
      "manager",
      "executionPeriod",
      "weight",
      "completion",
      "task",
      "target",
      "result",
      "results",
      "difficulties",
      "proposals",
      "strengths",
      "improvements",
    ].includes(key) || /^(score|time|owner)\d+$/.test(key)
  );
}
