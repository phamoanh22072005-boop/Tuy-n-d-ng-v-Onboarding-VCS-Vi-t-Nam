import { type RecordItem } from "../../../shared/domain";

export const defaultJobSkills: Record<
  string,
  { core: string[]; tools: string[]; soft: string[] }
> = {
  "Frontend Developer": {
    core: ["React", "TypeScript", "Tailwind CSS", "REST API", "JavaScript ES6+"],
    tools: ["Vite", "Git", "Zustand", "HTML5 / CSS3", "Postman"],
    soft: [
      "Tư duy giải quyết vấn đề",
      "Làm việc nhóm Agile",
      "Tối ưu trải nghiệm người dùng",
    ],
  },
  "Backend Developer": {
    core: ["Node.js", "Express", "MySQL", "RESTful API", "Docker"],
    tools: ["JWT", "TypeScript", "Redis", "Git", "Linux"],
    soft: ["Kiến trúc hệ thống", "Bảo mật dữ liệu", "Chủ động chịu trách nhiệm"],
  },
  "Business Analyst": {
    core: [
      "Phân tích nghiệp vụ",
      "User Story",
      "Agile / Scrum",
      "SQL cơ bản",
      "UML / BPMN",
    ],
    tools: ["Figma", "Jira / Confluence", "Draw.io", "Excel nâng cao"],
    soft: ["Giao tiếp & đàm phán", "Lắng nghe chủ động", "Tư duy logic & phản biện"],
  },
  "Chuyên viên Nhân sự": {
    core: [
      "Tuyển dụng IT",
      "Sàng lọc CV",
      "Kỹ thuật phỏng vấn",
      "Onboarding & Hội nhập",
      "Luật lao động",
    ],
    tools: ["Hệ thống ATS / HRIS", "LinkedIn Recruiter", "TopCV", "Google Workspace"],
    soft: ["Giao tiếp & kết nối nhân tài", "Đồng cảm & lắng nghe", "Quản lý thời gian"],
  },
  "Chuyên viên Kế toán": {
    core: [
      "Báo cáo tài chính",
      "Kế toán thuế & VAT",
      "Quyết toán chi phí",
      "Chuẩn mực kế toán VAS",
    ],
    tools: ["Phần mềm MISA", "Excel nâng cao", "Hóa đơn điện tử", "Phần mềm kế toán"],
    soft: ["Cẩn trọng & tỉ mỉ", "Bảo mật thông tin tài chính", "Tuân thủ quy trình"],
  },
  "Chuyên viên CSKH": {
    core: [
      "Chăm sóc khách hàng",
      "Hệ thống CRM",
      "Xử lý khiếu nại",
      "Tư vấn giải pháp sản phẩm",
    ],
    tools: ["Phần mềm CRM", "Zalo OA", "Tổng đài IP / Call Center", "Email CSKH"],
    soft: [
      "Giao tiếp & thuyết phục",
      "Kiên nhẫn & thấu hiểu",
      "Xử lý tình huống linh hoạt",
    ],
  },
};

export function getJobSkillsData(job: RecordItem) {
  const def = defaultJobSkills[job.data.position] ||
    defaultJobSkills[job.data.name] || {
      core: ["Kỹ năng chuyên môn", "Làm việc nhóm"],
      tools: ["Công cụ phần mềm", "Git / Office"],
      soft: ["Giao tiếp", "Trách nhiệm"],
    };
  if (job.data.skills) {
    const list = Array.isArray(job.data.skills)
      ? job.data.skills
      : String(job.data.skills)
          .split(/[,;]/)
          .map((s: string) => s.trim())
          .filter(Boolean);
    if (list.length) {
      return {
        core: list,
        tools: def.tools,
        soft: def.soft,
        all: [...list, ...def.tools, ...def.soft],
      };
    }
  }
  return { ...def, all: [...def.core, ...def.tools, ...def.soft] };
}

export function calcSkillMatch(jobSkills: string[], mySkills: string[]) {
  if (!mySkills.length) return null;
  const myLower = mySkills.map((s) => s.toLowerCase().trim());
  const matched = jobSkills.filter((js) => {
    const jsl = js.toLowerCase();
    return myLower.some((ms) => jsl === ms || jsl.includes(ms) || ms.includes(jsl));
  });
  const rate = Math.min(
    100,
    Math.round((matched.length / Math.max(1, Math.min(jobSkills.length, 5))) * 100),
  );
  return {
    rate,
    matchedCount: matched.length,
    total: Math.min(jobSkills.length, 5),
    matchedSkills: matched,
  };
}

export const POPULAR_SKILL_TAGS = [
  "Tất cả",
  "React",
  "TypeScript",
  "Node.js",
  "MySQL",
  "Figma",
  "Agile / Scrum",
  "Tuyển dụng IT",
  "Kế toán thuế",
  "MISA",
  "Hệ thống CRM",
];

export const MATCHER_SUGGESTIONS = [
  "React",
  "TypeScript",
  "Node.js",
  "Express",
  "MySQL",
  "Docker",
  "Tailwind CSS",
  "Figma",
  "Agile / Scrum",
  "SQL cơ bản",
  "Tuyển dụng IT",
  "Sàng lọc CV",
  "Báo cáo tài chính",
  "MISA",
  "Chăm sóc khách hàng",
  "Hệ thống CRM",
  "Git",
];
