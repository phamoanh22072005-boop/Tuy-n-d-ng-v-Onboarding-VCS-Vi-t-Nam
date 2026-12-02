import type { RecordItem } from "../../../shared/domain";
import { normalizeSearch } from "../../../lib/search";
import { defaultJobSkills } from "../../careers/lib/skills";
import { screeningRecommendation } from "../../../shared/policies/ai-screening";
import type {
  CandidateFilterState,
  CandidateStats,
  PipelineStageConfig,
  SortField,
  SortOrder,
} from "../types";

export const PIPELINE_STAGES: PipelineStageConfig[] = [
  {
    id: "screening",
    title: "1. Sàng lọc & Tiếp nhận",
    subtitle: "Hồ sơ mới gửi về từ các kênh",
    color: "#0267b2",
    accentBg: "#eaf5ff",
    statuses: ["Chờ sàng lọc", "Chờ lên lịch phỏng vấn"],
  },
  {
    id: "interviewing",
    title: "2. Phỏng vấn & Đánh giá",
    subtitle: "Đang xếp lịch hoặc đã phỏng vấn",
    color: "#7c3aed",
    accentBg: "#f5f3ff",
    statuses: ["Lên lịch phỏng vấn", "Đã lên lịch phỏng vấn", "Cân nhắc", "Phù hợp"],
  },
  {
    id: "offer",
    title: "3. Đề xuất Offer",
    subtitle: "Thương lượng và gửi thư mời",
    color: "#059669",
    accentBg: "#ecfdf5",
    statuses: ["Đang được đề xuất offer"],
  },
  {
    id: "onboarding",
    title: "4. Hội nhập & Tiếp nhận",
    subtitle: "Gia nhập công ty & thử việc",
    color: "#0891b2",
    accentBg: "#ecfeff",
    statuses: [
      "Chuẩn bị hội nhập",
      "Đang hội nhập",
      "Tiếp tục hội nhập",
      "Nhân viên chính thức",
    ],
  },
  {
    id: "archived",
    title: "5. Lưu trữ / Không phù hợp",
    subtitle: "Từ chối hoặc chưa đạt yêu cầu",
    color: "#64748b",
    accentBg: "#f8fafc",
    statuses: [
      "Chấm dứt hợp đồng",
      "Không phù hợp - Vòng CV",
      "Không phù hợp - Vòng PV",
      "Kết thúc tuyển dụng",
    ],
  },
];

export const POPULAR_SKILL_CATEGORIES: { name: string; skills: string[] }[] = [
  {
    name: "Công nghệ Frontend & Web",
    skills: [
      "React",
      "TypeScript",
      "Tailwind CSS",
      "JavaScript ES6+",
      "HTML5 / CSS3",
      "Vite",
      "Zustand",
    ],
  },
  {
    name: "Backend & Cơ sở dữ liệu",
    skills: [
      "Node.js",
      "Express",
      "MySQL",
      "RESTful API",
      "Docker",
      "Redis",
      "SQL cơ bản",
      "Linux",
    ],
  },
  {
    name: "Phân tích nghiệp vụ & Sản phẩm",
    skills: [
      "Phân tích nghiệp vụ",
      "User Story",
      "Agile / Scrum",
      "UML / BPMN",
      "Figma",
      "Jira / Confluence",
      "Draw.io",
    ],
  },
  {
    name: "Tuyển dụng & Vận hành nhân sự",
    skills: [
      "Tuyển dụng IT",
      "Sàng lọc CV",
      "Kỹ thuật phỏng vấn",
      "Onboarding & Hội nhập",
      "Luật lao động",
      "Hệ thống ATS / HRIS",
    ],
  },
  {
    name: "Tài chính & CSKH",
    skills: [
      "Báo cáo tài chính",
      "Kế toán thuế & VAT",
      "Phần mềm MISA",
      "Chăm sóc khách hàng",
      "Hệ thống CRM",
      "Xử lý khiếu nại",
    ],
  },
  {
    name: "Kỹ năng mềm",
    skills: [
      "Tư duy giải quyết vấn đề",
      "Làm việc nhóm Agile",
      "Giao tiếp & đàm phán",
      "Tư duy logic & phản biện",
    ],
  },
];

export function getCandidateSkills(record: RecordItem): string[] {
  const custom = record.data.skills;
  if (custom) {
    const list = Array.isArray(custom)
      ? custom
      : String(custom)
          .split(/[,;|\n]/)
          .map((s) => s.trim())
          .filter(Boolean);
    if (list.length) return Array.from(new Set(list));
  }
  // Fallback to default skills from position if available
  const pos = record.data.position;
  if (pos && defaultJobSkills[pos]) {
    return defaultJobSkills[pos].core;
  }
  return [];
}

export function calculateCandidateMatch(
  record: RecordItem,
  selectedSkills: string[],
): {
  matchRate: number;
  matched: string[];
  missing: string[];
  extra: string[];
} {
  if (!selectedSkills.length) {
    return {
      matchRate: 100,
      matched: [],
      missing: [],
      extra: getCandidateSkills(record),
    };
  }
  const candidateSkills = getCandidateSkills(record);
  const candLower = candidateSkills.map((s) => s.toLowerCase().trim());

  const matched: string[] = [];
  const missing: string[] = [];

  for (const skill of selectedSkills) {
    const sLower = skill.toLowerCase().trim();
    const found = candLower.some(
      (c) => c === sLower || c.includes(sLower) || sLower.includes(c),
    );
    if (found) {
      matched.push(skill);
    } else {
      missing.push(skill);
    }
  }

  const selLower = selectedSkills.map((s) => s.toLowerCase().trim());
  const extra = candidateSkills.filter(
    (c) =>
      !selLower.some((s) => c.toLowerCase().includes(s) || s.includes(c.toLowerCase())),
  );

  const matchRate = Math.round((matched.length / selectedSkills.length) * 100);

  return { matchRate, matched, missing, extra };
}

export function getCandidateAiFitAverage(record: RecordItem): number | null {
  const items = record.data.aiReview?.items;
  if (!Array.isArray(items)) return null;
  const scores = items
    .map((item: { fitPercent?: unknown }) => item.fitPercent)
    .filter(
      (score: unknown): score is number =>
        typeof score === "number" && Number.isFinite(score) && score >= 0 && score <= 100,
    );
  return scores.length
    ? Math.round(
        scores.reduce((total: number, score: number) => total + score, 0) / items.length,
      )
    : null;
}

export function getAiReviewStatus(record: RecordItem) {
  if (record.data.aiReview?.items?.length) {
    const res = screeningRecommendation(record.data.aiReview.items);
    return {
      type: "completed",
      status: res.status, // "documented" | "needs_review" | "propose_rejection"
      label:
        res.status === "documented"
          ? "Có bằng chứng JD"
          : res.status === "propose_rejection"
            ? "Đề xuất loại — cần HR xác minh"
            : "Cần kiểm tra thêm",
      coverage: record.data.aiReview.evidenceCoveragePercent ?? 0,
      items: record.data.aiReview.items,
    };
  }

  const auto = record.data.automaticAiReview;
  if (["pending", "processing", "retry_wait"].includes(auto?.status)) {
    return {
      type: "processing",
      status: "processing",
      label:
        auto.status === "retry_wait"
          ? `Đang chờ AI tự thử lại (${auto.attempts || 1}/5)`
          : "Đang tự động phân tích CV...",
      coverage: 0,
      items: [],
    };
  }

  if (auto?.status === "failed" || auto?.reason) {
    return {
      type: "failed",
      status: "failed",
      label:
        auto.reason === "cv_ocr_failed"
          ? "Chưa đọc được CV ảnh (OCR)"
          : auto.reason === "unsupported_cv_format"
            ? "Định dạng CV chưa hỗ trợ"
            : "AI chưa hoàn tất phân tích",
      coverage: 0,
      items: [],
    };
  }

  return {
    type: "none",
    status: "none",
    label: "Chưa có đánh giá AI",
    coverage: 0,
    items: [],
  };
}

export const candidateStatusGroups = [
  { value: "group:screening", label: "Chờ sàng lọc CV", statuses: PIPELINE_STAGES[0].statuses },
  { value: "group:interviewing", label: "Đang phỏng vấn", statuses: PIPELINE_STAGES[1].statuses },
  { value: "group:onboarding", label: "Offer & Hội nhập", statuses: [...PIPELINE_STAGES[2].statuses, ...PIPELINE_STAGES[3].statuses] },
];

export function candidateFitScore(record: RecordItem): number | null {
  const value = record.data.fit;
  if ((typeof value !== "number" && typeof value !== "string") || String(value).trim() === "") return null;
  const score = Number(value);
  return Number.isFinite(score) && score >= 0 && score <= 100 ? score : null;
}

export function calculateCandidateStats(candidates: RecordItem[]): CandidateStats {
  let pendingScreening = 0;
  let interviewing = 0;
  let offeredOrHired = 0;
  let aiDocumented = 0;
  let totalCoverage = 0;
  let coverageCount = 0;
  let duplicates = 0;

  for (const r of candidates) {
    if (r.duplicate) duplicates++;
    const status = r.status;

    if (status === "Chờ sàng lọc" || status === "Chờ lên lịch phỏng vấn") {
      pendingScreening++;
    } else if (
      status === "Lên lịch phỏng vấn" ||
      status === "Đã lên lịch phỏng vấn" ||
      status === "Cân nhắc" ||
      status === "Phù hợp"
    ) {
      interviewing++;
    } else if (
      status === "Đang được đề xuất offer" ||
      status === "Chuẩn bị hội nhập" ||
      status === "Đang hội nhập" ||
      status === "Tiếp tục hội nhập" ||
      status === "Nhân viên chính thức"
    ) {
      offeredOrHired++;
    }

    const ai = getAiReviewStatus(r);
    if (ai.status === "documented") {
      aiDocumented++;
    }
    if (r.data.aiReview?.evidenceCoveragePercent !== undefined) {
      totalCoverage += Number(r.data.aiReview.evidenceCoveragePercent);
      coverageCount++;
    }
  }

  const aiCoverageAvg = coverageCount ? Math.round(totalCoverage / coverageCount) : 0;

  return {
    total: candidates.length,
    pendingScreening,
    interviewing,
    offeredOrHired,
    aiDocumented,
    aiCoverageAvg,
    duplicates,
  };
}

export function filterAndSortCandidates(
  candidates: RecordItem[],
  filters: CandidateFilterState,
  sortField: SortField,
  sortOrder: SortOrder,
): RecordItem[] {
  let result = candidates.filter((r) => {
    // 1. Search text
    if (filters.search) {
      const tokens = normalizeSearch(filters.search).split(" ").filter(Boolean);
      const searchable = normalizeSearch([
        r.code, r.data.name, r.data.email, r.data.phone, r.data.school,
        r.data.specialty, r.data.position, r.data.department, ...getCandidateSkills(r),
      ].join(" "));
      if (!tokens.every(token => searchable.includes(token))) return false;
    }

    // 2. Status
    const statusGroup = candidateStatusGroups.find(group => group.value === filters.status);
    if (filters.status !== "all" && !(statusGroup ? statusGroup.statuses.includes(r.status) : r.status === filters.status)) {
      return false;
    }

    // 3. Position
    if (filters.position !== "all" && r.data.position !== filters.position) {
      return false;
    }

    // 4. Department
    if (filters.department !== "all" && r.data.department !== filters.department) {
      return false;
    }

    // 5. Source
    if (filters.source !== "all" && (r.data.source || "Khác") !== filters.source) {
      return false;
    }

    // 6. Fit score
    const fit = candidateFitScore(r);
    if (filters.fitScore === "high" && !(fit !== null && fit >= 80)) return false;
    if (filters.fitScore === "medium" && !(fit !== null && fit >= 60 && fit < 80)) return false;
    if (filters.fitScore === "low" && !(fit !== null && fit < 60))
      return false;
    if (filters.fitScore === "none" && fit !== null)
      return false;

    // 7. Duplicate only
    if (filters.onlyDuplicates && !r.duplicate) {
      return false;
    }

    // 8. AI Screening
    if (filters.aiStatus !== "all") {
      const ai = getAiReviewStatus(r);
      if (filters.aiStatus === "processing" && ai.status !== "processing") return false;
      if (filters.aiStatus === "documented" && ai.status !== "documented") return false;
      if (filters.aiStatus === "needs_review" && ai.status !== "needs_review")
        return false;
      if (filters.aiStatus === "propose_rejection" && ai.status !== "propose_rejection")
        return false;
    }

    // 9. Selected skills minimum match
    if (filters.selectedSkills.length > 0) {
      const { matchRate } = calculateCandidateMatch(r, filters.selectedSkills);
      if (matchRate < filters.minSkillMatch) return false;
    }

    return true;
  });

  // Sorting
  result.sort((a, b) => {
    let cmp = 0;
    if (sortField === "name") {
      cmp = (a.data.name || "").localeCompare(b.data.name || "", "vi");
    } else if (sortField === "code") {
      cmp = (a.code || "").localeCompare(b.code || "");
    } else if (sortField === "fit") {
      const fitA = Number(a.data.fit) || 0;
      const fitB = Number(b.data.fit) || 0;
      cmp = fitA - fitB;
    } else if (sortField === "createdAt") {
      cmp = new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime();
    } else if (sortField === "matchRate") {
      const matchA = calculateCandidateMatch(a, filters.selectedSkills).matchRate;
      const matchB = calculateCandidateMatch(b, filters.selectedSkills).matchRate;
      cmp = matchA - matchB;
    }
    return sortOrder === "asc" ? cmp : -cmp;
  });

  return result;
}
