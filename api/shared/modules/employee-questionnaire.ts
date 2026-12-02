import type { Field } from "../types/index.js";
import { f } from "./fields.js";

// Text inputs retain the source questionnaire's free-form “Khác” answers.
const personal: Field[] = [
  f("birthName", "Họ và tên khai sinh"),
  f("alternateName", "Tên gọi khác (nếu có)"),
  f("identityNumber", "Số CCCD / CMND / Hộ chiếu"),
  f("identityIssuedOn", "Ngày cấp CCCD / CMND / Hộ chiếu", { type: "date" }),
  f("gender", "Giới tính", { type: "select", options: ["Nam", "Nữ"] }),
  f("maritalStatus", "Tình trạng hôn nhân (Độc thân / Đã kết hôn / Khác: ghi rõ)"),
  f("birthDate", "Ngày sinh", { type: "date" }),
  f("birthPlace", "Nơi sinh (tỉnh/thành phố; Khác: ghi rõ)"),
  f("hometown", "Quê quán"),
  f("ethnicity", "Dân tộc (Kinh / Khác: ghi rõ)"),
  f("religion", "Tôn giáo (Phật giáo / Công giáo / Khác: ghi rõ)"),
  f("personalPhone", "Số điện thoại cá nhân"),
  f("personalEmail", "Email cá nhân", { type: "email" }),
  f("permanentAddress", "Địa chỉ đăng ký thường trú", { type: "textarea" }),
  f("currentAddress", "Nơi ở hiện tại", { type: "textarea" }),
  f("socialInsuranceNumber", "Số BHXH (nếu có)"),
  f("personalTaxNumber", "Mã số thuế cá nhân (nếu có)"),
  f("bankAccountOwner", "Tên tài khoản ngân hàng"),
  f("bankAccountNumber", "Số tài khoản ngân hàng"),
  f("bankName", "Ngân hàng (Khác: ghi rõ)"),
  f("bankBranch", "Chi nhánh ngân hàng"),
  f("emergencyContact", "Thông tin người báo tin khi cần (họ tên, liên hệ)"),
  f("emergencyRelationship", "Quan hệ với người báo tin"),
];
const qualifications: Field[] = [
  f("generalEducation", "Trình độ văn hóa (12/12, 11/12, 10/12 / Khác: ghi rõ)"),
  f(
    "highestTrainingLevel",
    "Trình độ đào tạo cao nhất (Trung cấp / Cao đẳng / Đại học / Trên đại học / Khác: ghi rõ)",
  ),
  f("trainingSchool", "Nơi đào tạo bằng cấp"),
  f("trainingSpecialty", "Chuyên ngành đào tạo"),
  f("degreeClassification", "Xếp loại bằng cấp", {
    type: "select",
    options: [
      "Xuất sắc",
      "Giỏi",
      "Khá",
      "Trung bình - Khá",
      "Trung bình",
      "Chưa nhận bằng",
    ],
  }),
  f("graduationYear", "Năm tốt nghiệp", { type: "number", min: 1900, max: 2100 }),
  ...[
    ["professional", "chuyên môn"],
    ["it", "Tin học/Công nghệ"],
    ["language", "ngoại ngữ"],
  ].flatMap(([key, label]) => [
    f(`${key}Certificate`, `Có chứng chỉ ${label}?`, {
      type: "select",
      options: ["Có", "Không"],
    }),
    f(
      `${key}CertificateDetails`,
      key === "language"
        ? "Loại ngôn ngữ, tên chứng chỉ & level (nếu có)"
        : `Tên chứng chỉ ${label} (nếu có)`,
      { type: "textarea" },
    ),
  ]),
  f("otherCertificates", "Chứng chỉ khác (nếu có)", { type: "textarea" }),
];
const family: Field[] = [
  ...[
    ["spouse", "Vợ/Chồng"],
    ["father", "Cha"],
    ["mother", "Mẹ"],
  ].flatMap(([key, label]) => [
    f(`${key}Name`, `Họ và tên ${label}`),
    f(`${key}BirthYear`, `Năm sinh ${label}`, { type: "number", min: 1900, max: 2100 }),
    f(`${key}Occupation`, `Nghề nghiệp ${label}`),
  ]),
  ...[1, 2].flatMap((i) => [
    f(`child${i}Name`, `Họ và tên Con thứ ${i}`),
    f(`child${i}BirthDate`, `Ngày sinh Con thứ ${i}`, { type: "date" }),
  ]),
  f("otherChildren", "Họ tên, ngày/tháng/năm sinh Con (từ con thứ ba)", {
    type: "textarea",
  }),
];
const experience = [1, 2].flatMap((i) => [
  f(`company${i}Name`, `Tên Công ty ${i}`),
  f(`company${i}Duration`, `Thời gian làm việc tại Công ty ${i}`, {
    type: "select",
    options: ["Dưới 6 tháng", "6 - 12 tháng", "1 - 2 năm", "2 - 3 năm", "Trên 3 năm"],
  }),
  f(`company${i}Title`, `Chức vụ tại Công ty ${i} (Khác: ghi rõ)`),
  f(`company${i}MainTasks`, `Công việc chính tại Công ty ${i}`, { type: "textarea" }),
  f(`company${i}LeavingReason`, `Lý do nghỉ việc tại Công ty ${i} (Khác: ghi rõ)`, {
    type: "textarea",
  }),
]);

const questionnaireOptions: Record<string, string[]> = {
  maritalStatus: ["Độc thân", "Đã kết hôn"],
  birthPlace: ["Hà Nội", "Thái Bình", "Bắc Giang", "Nam Định"],
  ethnicity: ["Kinh"],
  religion: ["Phật giáo", "Công giáo"],
  bankName: [
    "Techcombank",
    "Vietcombank",
    "MB Bank",
    "BIDV",
    "VietinBank",
    "VPBank",
    "Agribank",
  ],
  generalEducation: ["12/12", "11/12", "10/12"],
  highestTrainingLevel: ["Trung cấp", "Cao đẳng", "Đại học", "Trên đại học"],
  ...Object.fromEntries(
    [1, 2].flatMap((i) => [
      [
        `company${i}Title`,
        [
          "Thực tập sinh / Học việc",
          "Nhân viên / Chuyên viên",
          "Chuyên gia / Cố vấn chuyên môn",
          "Trưởng nhóm",
          "Trưởng phòng / Phó phòng",
          "Giám đốc / Phó giám đốc",
        ],
      ],
      [
        `company${i}LeavingReason`,
        [
          "Thu nhập không phù hợp",
          "Không có cơ hội phát triển",
          "Môi trường không phù hợp",
          "Thay đổi định hướng cá nhân",
          "Khoảng cách di chuyển",
          "Công việc áp lực cao",
          ...(i === 1 ? ["Hết thời gian thực tập"] : []),
        ],
      ],
    ]),
  ),
};
export const employeeQuestionnaireFields: Field[] = [
  ...personal.map((field) => ({ ...field, section: "I. Thông tin cá nhân & liên hệ" })),
  ...qualifications.map((field) => ({ ...field, section: "II. Bằng cấp & chứng chỉ" })),
  ...family.map((field) => ({ ...field, section: "III. Thông tin gia đình" })),
  ...experience.map((field) => ({ ...field, section: "IV. Kinh nghiệm làm việc" })),
  f("agreed", "Cam đoan và xác nhận thông tin", { section: "IV. Kinh nghiệm làm việc" }),
].map((field) =>
  questionnaireOptions[field.key]
    ? {
        ...field,
        type: "select" as const,
        options: questionnaireOptions[field.key],
        allowCustom: true,
      }
    : field,
);
