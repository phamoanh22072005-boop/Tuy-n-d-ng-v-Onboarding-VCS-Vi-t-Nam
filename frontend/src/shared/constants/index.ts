export const roles = ["HR", "DEPT_MANAGER", "DIRECTOR", "INTERVIEWER", "ADMIN"] as const;

export const roleLabels: Record<string, string> = {
  HR: "Nhân sự",
  DEPT_MANAGER: "Trưởng phòng",
  DIRECTOR: "Giám đốc",
  INTERVIEWER: "Người phỏng vấn",
  ADMIN: "Quản trị viên",
};

export const departments = [
  "Phòng Tổ chức hành chính",
  "Phòng Tài chính, Kế toán và đầu tư",
  "Phòng Công nghệ",
  "Phòng Nghiên cứu - phát triển",
  "Phòng Triển khai - chăm sóc khách hàng",
];

export const location = "VCS Việt Nam — Tòa B, số 101 Láng Hạ, Đống Đa, Hà Nội";

export const approvalStates = [
  "Bản nháp",
  "Chờ phê duyệt",
  "Yêu cầu chỉnh sửa",
  "Được chấp nhận",
  "Từ chối",
];

export const evaluationCriteria = [
  "Hiểu biết về lĩnh vực chuyên môn",
  "Kiến thức và nghiệp vụ theo yêu cầu",
  "Vận dụng kiến thức vào thực tế",
  "Phân tích và tư duy giải quyết vấn đề",
  "Năng lực phù hợp với vị trí",
  "Giao tiếp và trình bày",
  "Phối hợp và làm việc nhóm",
  "Lập kế hoạch và tổ chức công việc",
  "Sử dụng công cụ/phần mềm",
  "Xử lý tình huống",
  "Trách nhiệm và tính chủ động",
  "Học hỏi và thích nghi",
  "Tác phong và thái độ",
  "Phù hợp với văn hóa VCS",
  "Động lực và định hướng phát triển",
];

export const onboardingTasks = [
  "Gặp quản lý trực tiếp",
  "Nhận thiết bị",
  "Hướng dẫn hệ thống",
  "Ký hợp đồng",
];

export const legacyDocumentChecklist = [
  "Bản sao CCCD",
  "Hồ sơ lao động",
  "Bằng cấp / chứng chỉ",
  "Tài liệu bảo hiểm",
];

export const archivedDocumentChecklist = [
  "Bản sao CCCD",
  "Sơ yếu lý lịch",
  "Giấy khám sức khỏe",
  "Bằng cấp/ chứng chỉ",
  "Bảo hiểm xã hội",
  "Hợp đồng thử việc",
  "Hợp đồng bảo mật thông tin",
  "Hợp đồng lao động",
];

// Storage indexes are kept in employeeDocumentSlots to preserve existing uploads.
export const documentChecklist = [
  "Sơ yếu lý lịch", "Giấy khám sức khỏe", "Bản sao CCCD",
  "Bằng cấp / chứng chỉ", "Ảnh chân dung", "Hồ sơ BHXH (nếu có)",
];
