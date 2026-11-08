import { useState } from "react";
import {
  Printer,
  ClipboardList,
  BriefcaseBusiness,
  FileBarChart2,
  Info,
  ChevronDown,
  CalendarDays,
  Target,
  Check,
  CircleHelp,
  FolderSearch,
} from "lucide-react";
import { moduleMap, type RecordItem } from "../../../shared/domain";
import { date } from "../../../lib/format";
import { PrintPreview } from "./PrintPreview";
import { recruitmentPrintDocument, type PrintDocument } from "../lib/print-document";
import {
  recruitmentReport,
  recruitmentColumns,
  candidatePlanId,
  reportDate,
  reportCountingNote,
  reportInterviewNote,
  addCounts,
} from "../lib/recruitment-report";

export function RecruitmentReports({
  records,
  from,
  to,
  author,
  unit,
  access,
}: {
  records: RecordItem[];
  from: string;
  to: string;
  author: string;
  unit: string;
  access: (module: string) => boolean;
}) {
  const [mode, setMode] = useState<"plan" | "position">("plan");
  const [planId, setPlanId] = useState("");
  const [position, setPosition] = useState("");
  const [planIds, setPlanIds] = useState<string[] | null>(null);
  const [print, setPrint] = useState<PrintDocument | null>(null);
  const plans = records.filter((record) => record.module === "plans");
  const positionKey = (plan: RecordItem) =>
    JSON.stringify([
      plan.data.positionId || plan.data.position || "",
      plan.data.department || "",
    ]);
  const positions = [
    ...new Map(
      plans.map((plan) => [
        positionKey(plan),
        `${plan.data.position || "Chưa có vị trí"} · ${plan.data.department || "Chưa có phòng ban"}`,
      ]),
    ).entries(),
  ];
  const positionPlans = plans.filter(
    (plan) => !position || positionKey(plan) === position,
  );
  const selected =
    mode === "plan"
      ? plans.filter((plan) => plan.id === (planId || plans[0]?.id))
      : positionPlans.filter((plan) => planIds === null || planIds.includes(plan.id));
  const invalidDates = !from || !to || from > to;
  const required = [
    "plans",
    "candidates",
    "jobs",
    "jobDescriptions",
    "interviews",
    "evaluations",
    "offers",
    "onboarding",
  ];
  const missing = required.filter((module) => !access(module));
  const results =
    invalidDates || missing.length ? [] : recruitmentReport(selected, records, from, to);
  const totals = addCounts(results.map((result) => result.counts));
  const knownPlans = new Set(plans.map((plan) => plan.id));
  const lookup = new Map(records.map((record) => [record.id, record]));
  const unlinked = records.filter(
    (record) =>
      record.module === "candidates" &&
      reportDate(record.createdAt) >= from &&
      reportDate(record.createdAt) <= to &&
      !knownPlans.has(candidatePlanId(record, records, lookup) || ""),
  ).length;
  const selectedPositionIds = planIds ?? positionPlans.map((plan) => plan.id);
  const togglePlan = (id: string, checked: boolean) =>
    setPlanIds(
      checked
        ? [...new Set([...selectedPositionIds, id])]
        : selectedPositionIds.filter((value) => value !== id),
    );
  return (
    <section className="panel recruitment-reports reports-builder">
      <div className="reports-builder-head">
        <div className="reports-panel-title">
          <span className="reports-section-icon">
            <FileBarChart2 size={21} />
          </span>
          <div>
            <h2>Báo cáo kết quả tuyển dụng</h2>
            <p>Chọn phạm vi, kiểm tra số liệu và xuất bản in.</p>
          </div>
        </div>
        <div className="reports-print-action">
          <span className="reports-paper-badge">A4 ngang</span>
          <button
            className="btn primary"
            aria-label="Xem trước / In A4 ngang"
            disabled={invalidDates || !!missing.length || !selected.length}
            onClick={() =>
              setPrint(recruitmentPrintDocument(results, from, to, mode, author, unit))
            }
          >
            <Printer size={17} /> Xem trước & in
          </button>
        </div>
      </div>
      <div className="reports-builder-body">
        <div className="reports-mode-tabs" role="tablist" aria-label="Loại báo cáo">
          <button
            id="report-plan-tab"
            role="tab"
            aria-label="Theo kế hoạch"
            aria-selected={mode === "plan"}
            aria-controls="report-plan-scope"
            onClick={() => setMode("plan")}
          >
            <span className="reports-mode-icon">
              <ClipboardList size={21} />
            </span>
            <span>
              <strong>Theo kế hoạch</strong>
              <small>Chi tiết từng tuần và nguồn tuyển dụng</small>
            </span>
            <span className="reports-mode-check">
              {mode === "plan" && <Check size={13} />}
            </span>
          </button>
          <button
            id="report-position-tab"
            role="tab"
            aria-label="Theo vị trí"
            aria-selected={mode === "position"}
            aria-controls="report-position-scope"
            onClick={() => setMode("position")}
          >
            <span className="reports-mode-icon">
              <BriefcaseBusiness size={21} />
            </span>
            <span>
              <strong>Theo vị trí</strong>
              <small>Tổng hợp một vị trí từ nhiều kế hoạch</small>
            </span>
            <span className="reports-mode-check">
              {mode === "position" && <Check size={13} />}
            </span>
          </button>
        </div>
        <div
          id={mode === "plan" ? "report-plan-scope" : "report-position-scope"}
          role="tabpanel"
          aria-labelledby={mode === "plan" ? "report-plan-tab" : "report-position-tab"}
          className={`reports-scope ${mode === "position" ? "reports-scope-position" : ""}`}
        >
          {mode === "plan" ? (
            <label>
              Kế hoạch tuyển dụng
              <select
                aria-label="Kế hoạch báo cáo"
                value={planId || plans[0]?.id || ""}
                onChange={(event) => setPlanId(event.target.value)}
              >
                {!plans.length && <option value="">Chưa có kế hoạch</option>}
                {plans.map((plan) => (
                  <option key={plan.id} value={plan.id}>
                    {plan.code} · {plan.data.name}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <>
              <label>
                Vị trí tuyển dụng
                <select
                  aria-label="Vị trí báo cáo"
                  value={position}
                  onChange={(event) => {
                    setPosition(event.target.value);
                    setPlanIds(null);
                  }}
                >
                  <option value="">Tất cả vị trí</option>
                  {positions.map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
                <small>Chọn vị trí để xem các kế hoạch tương ứng.</small>
              </label>
              <fieldset
                className="reports-plan-picker"
                aria-label="Các kế hoạch tổng hợp"
              >
                <legend>
                  Kế hoạch cần tổng hợp{" "}
                  <span>
                    {selected.length}/{positionPlans.length}
                  </span>
                </legend>
                <div className="reports-plan-picker-actions">
                  <span>{selected.length} kế hoạch được chọn</span>
                  <button type="button" onClick={() => setPlanIds(null)}>
                    Chọn tất cả
                  </button>
                  <button type="button" onClick={() => setPlanIds([])}>
                    Bỏ chọn
                  </button>
                </div>
                <div className="reports-plan-options">
                  {positionPlans.map((plan) => (
                    <label key={plan.id}>
                      <input
                        type="checkbox"
                        aria-label={`${plan.code} · ${plan.data.name}`}
                        checked={selectedPositionIds.includes(plan.id)}
                        onChange={(event) => togglePlan(plan.id, event.target.checked)}
                      />
                      <span>
                        <b>{plan.code}</b>
                        <span>{plan.data.name}</span>
                      </span>
                    </label>
                  ))}
                  {!positionPlans.length && <p>Chưa có kế hoạch cho vị trí này.</p>}
                </div>
              </fieldset>
            </>
          )}
          <div className="reports-scope-period">
            <CalendarDays size={16} />
            <span>
              {date(from)} <span aria-hidden="true">→</span> {date(to)}
            </span>
            <span className="reports-count-chip">{selected.length} kế hoạch</span>
          </div>
        </div>
        {!!missing.length && (
          <p className="notice reports-permission-note">
            Để lập đầy đủ báo cáo, cần quyền xem:{" "}
            {missing.map((key) => moduleMap[key]?.label || key).join(", ")}.
          </p>
        )}
        {unlinked > 0 && !invalidDates && (
          <div className="reports-data-note">
            <Info size={18} />
            <div>
              <strong>Có {unlinked} hồ sơ trong kỳ chưa liên kết với kế hoạch.</strong>
              <p>Các hồ sơ này chưa nằm trong số liệu theo kế hoạch/vị trí.</p>
            </div>
          </div>
        )}
        {results.length > 0 && (
          <div className="reports-scope-summary" aria-label="Tổng hợp phạm vi đang chọn">
            <span>PHẠM VI ĐANG CHỌN</span>
            <div>
              <strong>{results.length}</strong> kế hoạch
            </div>
            <div>
              <strong>{totals[0]}</strong> hồ sơ
            </div>
            <div>
              <strong>{totals[6]}</strong> offer đã gửi
            </div>
            <div>
              <strong>{totals[8]}</strong> chính thức
            </div>
          </div>
        )}
      </div>
      <div className="reports-results">
        {!selected.length && !missing.length && (
          <div className="reports-result-empty">
            <FolderSearch size={30} />
            <h3>Chưa có kế hoạch phù hợp</h3>
            <p>Chọn một kế hoạch hoặc thay đổi vị trí để xem số liệu.</p>
          </div>
        )}
        {results.map((result, index) => (
          <details
            className="reports-result-card"
            key={result.plan.id}
            open={index === 0}
          >
            <summary>
              <div className="reports-result-heading">
                <div className="reports-result-title">
                  <span className="reports-plan-code">{result.plan.code}</span>
                  <h3>{result.plan.data.name}</h3>
                </div>
                <p>
                  {result.plan.data.position} <span>·</span> {result.plan.data.department}
                </p>
              </div>
              <span className="reports-plan-target">
                <Target size={16} /> Chỉ tiêu{" "}
                <strong>{result.plan.data.quantity || 0}</strong>
              </span>
              <ChevronDown size={18} className="reports-result-chevron" />
            </summary>
            <div className="reports-result-toolbar">
              <span>Số liệu theo nguồn tuyển dụng</span>
              <small>Dấu — thể hiện giá trị 0</small>
            </div>
            <div
              className="table-scroll reports-funnel-scroll"
              role="region"
              aria-label={`Bảng kết quả ${result.plan.code}`}
              tabIndex={0}
            >
              <table className="reports-funnel-table">
                <colgroup>
                  <col className="reports-source-col" />
                  {recruitmentColumns.map((label, i) => (
                    <col key={label} className={`reports-value-col reports-col-${i}`} />
                  ))}
                </colgroup>
                <thead>
                  <tr>
                    <th rowSpan={2} scope="col">
                      Nguồn tuyển dụng
                    </th>
                    <th colSpan={2} scope="colgroup">
                      Hồ sơ
                    </th>
                    <th colSpan={4} scope="colgroup">
                      Phỏng vấn
                    </th>
                    <th rowSpan={2} scope="col">
                      Offer
                    </th>
                    <th rowSpan={2} scope="col">
                      Thử việc
                    </th>
                    <th rowSpan={2} scope="col">
                      Chính thức
                    </th>
                  </tr>
                  <tr>
                    {[
                      "Tiếp nhận",
                      "Đạt yêu cầu",
                      "Tham gia V1",
                      "Đạt V1",
                      "Tham gia V2",
                      "Đạt V2",
                    ].map((label) => (
                      <th scope="col" key={label}>
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {result.sources.map((source, i) => (
                    <tr key={source.source}>
                      <th scope="row">
                        <span className={`reports-source-dot tone-${i % 5}`} />
                        {source.source}
                      </th>
                      {source.counts.map((count, countIndex) => (
                        <td key={countIndex}>
                          {count || (
                            <span className="reports-zero" aria-label="0">
                              —
                            </span>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <th scope="row">Tổng số</th>
                    {result.counts.map((count, i) => (
                      <td key={i}>{count}</td>
                    ))}
                  </tr>
                </tfoot>
              </table>
            </div>
          </details>
        ))}
      </div>
      <details className="reports-method">
        <summary>
          <CircleHelp size={17} /> Cách tính số liệu <ChevronDown size={15} />
        </summary>
        <div>
          <p>{reportCountingNote}</p>
          <p>{reportInterviewNote}</p>
          <p>
            Hồ sơ đạt yêu cầu dựa trên trạng thái đã qua sàng lọc hoặc có kết quả ở các
            bước tiếp theo. Offer được duyệt nhưng chưa gửi chưa được tính là Offer đã
            nhận.
          </p>
        </div>
      </details>
      {print && <PrintPreview document={print} onClose={() => setPrint(null)} />}
    </section>
  );
}
