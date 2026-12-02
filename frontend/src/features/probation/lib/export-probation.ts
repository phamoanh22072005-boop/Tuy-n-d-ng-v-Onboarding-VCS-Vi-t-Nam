import {
  probationCriteria,
  probationEvaluationCurrent,
  probationKpiSummary,
  probationTemplateCriteria,
  probationNarrativeFields,
  probationRecommendationLabels,
  type RecordItem,
  type ProbationKpi,
} from "../../../shared/domain";
export function probationExportRows(record: RecordItem): unknown[][] {
  const e = record.data.probationEvaluation;
  if (!e) return [];
  if (e.formVersion === 2) {
    const info = e.employeeInfo || record.data.probationEmployeeInfo || {};
    const hr = record.data.probationHrAssessment;
    const hasScores = e.ratings.every((rating: { score?: number }) => typeof rating.score === "number");
    const completionLabels: Record<string, string> = {
      excellent: "Xuất sắc",
      good: "Tốt",
      average: "Trung bình",
      yes: "Có",
      no: "Không",
    };
    return [
      ["Phiếu đánh giá hội nhập", record.code],
      ["Họ và tên", info.name || record.data.name],
      ["Ngày sinh", info.birthDate],
      ["Vị trí công việc", info.position || record.data.position],
      ["Đơn vị công tác", info.department || record.data.department],
      ["Thời gian thử việc (tháng)", info.probationMonths],
      ["Từ ngày", info.probationStart],
      ["Đến ngày", info.probationEnd],
      ["Mức lương thử việc", info.probationSalary],
      ["Người hướng dẫn / Quản lý trực tiếp", info.manager],
      ["Người đánh giá", e.by],
      ["Thời gian", e.at],
      [
        "Hiệu lực đánh giá",
        probationEvaluationCurrent(record.data) ? "Hiện hành" : "Cần đánh giá lại",
      ],
      [],
      [
        "Nội dung / Chương trình thử việc",
        "Hệ số",
        "Tiêu chuẩn hoàn thành",
        "Mức độ hoàn thành",
        ...(hasScores ? ["Xếp loại", "Điểm đạt (0–10)"] : []),
      ],
      ...probationTemplateCriteria.map((criterion, i) => [
        criterion.label,
        criterion.weight,
        criterion.target,
        completionLabels[e.ratings[i].completion],
        ...(hasScores ? [e.ratings[i].classification, e.ratings[i].score] : []),
      ]),
      ...(hasScores && e.total != null ? [["Điểm trung bình /10", e.total]] : []),
      ["Xếp loại chung", e.overallRating],
      ...probationNarrativeFields.map(([key, label]) => [label, e[key]]),
      ["Đề xuất của quản lý trực tiếp", probationRecommendationLabels[e.recommendation]],
      [],
      ["Đánh giá phòng Nhân sự"],
      ...(hr?.formVersion === 2
        ? [
            [
              "Kết quả công việc",
              hr.workAgreement === "agree" ? "Đồng ý" : "Không đồng ý",
            ],
            ["Lý do", hr.workReason],
            [
              "Đánh giá năng lực",
              hr.competencyAgreement === "agree" ? "Đồng ý" : "Không đồng ý",
            ],
            ["Nội dung khác biệt", hr.competencyReason],
            ["Nhận xét của bộ phận Nhân sự", hr.comments],
            ["Đề xuất HR", probationRecommendationLabels[hr.recommendation]],
            ["Người đánh giá HR", hr.by],
            ["Thời gian đánh giá HR", hr.at],
          ]
        : []),
      ...(record.data.probationExtensions || []).flatMap((extension: any, i: number) => [
        [`Gia hạn #${i + 1}`, extension.extensionEnd],
        ["Lý do gia hạn", extension.reason],
      ]),
      ["Quyết định HR", record.data.probationDecision?.outcome || ""],
      ["Ngày hiệu lực", record.data.probationDecision?.effectiveDate || ""],
    ];
  }
  return [
    ["Phiếu đánh giá hội nhập", record.code],
    ["Nhân viên", record.data.name],
    ["Vị trí", record.data.position],
    ["Phòng ban", record.data.department],
    ["Người đánh giá", e.by],
    ["Thời gian", e.at],
    ["Số báo cáo", e.reportCount],
    [
      "Hiệu lực đánh giá",
      probationEvaluationCurrent(record.data) ? "Hiện hành" : "Cần đánh giá lại",
    ],
    [],
    ["Công việc", "Chỉ tiêu", "Trọng số (%)", "Kết quả", "Hoàn thành (%)", "Nhận xét"],
    ...(e.kpis || []).map((k: ProbationKpi) => [
      k.task,
      k.target,
      k.weight,
      k.result,
      k.completion,
      k.notes,
    ]),
    ["Hoàn thành có trọng số (%)", probationKpiSummary(e.kpis).weightedCompletion ?? ""],
    [],
    ["Tiêu chí", "Điểm (1?5)"],
    ...probationCriteria.map((label, i) => [label, e[`score${i}`]]),
    ["Tổng điểm", e.total],
    ["Điểm mạnh", e.strengths],
    ["Cải thiện", e.improvements],
    ["Đề xuất", e.recommendation === "pass" ? "Đạt" : "Không đạt"],
    ["Quyết định HR", record.data.probationDecision?.outcome || ""],
    ["Ngày hiệu lực", record.data.probationDecision?.effectiveDate || ""],
  ];
}
export function probationCsv(record: RecordItem): string {
  const escape = (value: unknown) => {
    let text = String(value ?? "");
    if (/^[\s]*[=+@-]/.test(text) || /^[\t\r]/.test(text)) text = "'" + text;
    return '"' + text.replaceAll('"', '""') + '"';
  };
  return (
    "\ufeff" +
    probationExportRows(record)
      .map((row) => row.map(escape).join(","))
      .join("\r\n")
  );
}
export function exportProbationCsv(record: RecordItem) {
  const url = URL.createObjectURL(
    new Blob([probationCsv(record)], { type: "text/csv;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = `danh-gia-hoi-nhap-${record.code}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
