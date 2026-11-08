import {
  LayoutDashboard,
  FileText,
  ClipboardList,
  Users,
  CalendarDays,
  UserCheck,
  BriefcaseBusiness,
  BookOpen,
  FolderOpen,
  GraduationCap,
  BarChart3,
  ShieldCheck,
  Layers,
  type LucideIcon,
} from "lucide-react";

export const icons: Record<string, LucideIcon> = {
  dashboard: LayoutDashboard,
  proposals: FileText,
  plans: ClipboardList,
  positions: BriefcaseBusiness,
  jobDescriptions: BookOpen,
  tests: ClipboardList,
  jobs: Layers,
  candidates: Users,
  interviews: CalendarDays,
  evaluations: UserCheck,
  offers: BriefcaseBusiness,
  employeeFiles: FolderOpen,
  onboarding: GraduationCap,
  onboardingEvaluations: UserCheck,
  documents: BookOpen,
  reports: BarChart3,
  users: Users,
  roles: ShieldCheck,
  permissions: ShieldCheck,
};

export const navGroups = [
  { title: "KHÔNG GIAN LÀM VIỆC", items: ["dashboard"] },
  {
    title: "TUYỂN DỤNG",
    items: [
      "positions",
      "proposals",
      "plans",
      "jobDescriptions",
      "tests",
      "jobs",
      "candidates",
      "interviews",
      "evaluations",
      "offers",
    ],
  },
  {
    title: "HỘI NHẬP NHÂN SỰ",
    items: ["employeeFiles", "onboarding", "onboardingEvaluations", "documents"],
  },
  {
    title: "QUẢN LÝ",
    items: ["reports", "users", "roles", "permissions"],
  },
];

export const navigationLabels: Record<string, string> = {
  dashboard: "Tổng quan",
  reports: "Báo cáo & thống kê",
  roles: "Vai trò & phân quyền",
  onboardingEvaluations: "Đánh giá hội nhập",
};
