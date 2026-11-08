export function formatInterviewerReviews(items: {
  interviewer?: string;
  round?: string;
  notes?: string;
  result?: string;
}[]): string {
  return items.map((item) => {
    const author = item.interviewer?.trim() || "Chưa có tên người phỏng vấn";
    const round = item.round?.trim() ? ` · ${item.round.trim()}` : "";
    const notes = item.notes?.trim() || "Chưa có nhận xét chi tiết";
    return `${author}${round}: ${notes}${item.result ? ` (${item.result})` : ""}`;
  }).join("\n");
}
