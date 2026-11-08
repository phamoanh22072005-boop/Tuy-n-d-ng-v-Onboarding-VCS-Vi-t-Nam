export type ViewMode = "table" | "kanban" | "skills" | "ai";

export type SortField = "name" | "code" | "fit" | "createdAt" | "matchRate";
export type SortOrder = "asc" | "desc";

export interface CandidateFilterState {
  search: string;
  status: string;
  position: string;
  department: string;
  source: string;
  fitScore: "all" | "high" | "medium" | "low" | "none";
  aiStatus: "all" | "documented" | "needs_review" | "propose_rejection" | "processing";
  onlyDuplicates: boolean;
  selectedSkills: string[];
  minSkillMatch: number;
}

export interface CandidateStats {
  total: number;
  pendingScreening: number;
  interviewing: number;
  offeredOrHired: number;
  aiDocumented: number;
  aiCoverageAvg: number;
  duplicates: number;
}

export interface PipelineStageConfig {
  id: string;
  title: string;
  subtitle: string;
  color: string;
  accentBg: string;
  statuses: string[];
}
