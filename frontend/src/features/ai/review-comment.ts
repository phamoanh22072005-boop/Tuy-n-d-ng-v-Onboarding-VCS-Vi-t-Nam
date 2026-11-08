import { screeningComment } from "../../shared/policies/ai-screening";

export function reviewComment(item: {
  choice: string;
  requirement?: string;
  fitPercent?: number | null;
  comment?: string;
  commentVersion?: string;
}): string {
  if (item.commentVersion && item.comment) return item.comment;
  // Also improve saved boilerplate without rerunning AI or changing judgments.
  if (item.comment && !/bằng chứng|mâu thuẫn/i.test(item.comment)) return item.comment;
  return screeningComment(item.choice, item.requirement, item.fitPercent);
}
