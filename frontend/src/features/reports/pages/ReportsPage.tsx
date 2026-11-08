import { useState } from "react";
import {
  Users,
  CalendarDays,
  BriefcaseBusiness,
  GraduationCap,
  Download,
  RefreshCw,
  CalendarRange,
  ChartNoAxesCombined,
  FileBarChart2,
  Layers,
} from "lucide-react";
import { hasAccess } from "../../../lib/access";
import { useAuth } from "../../auth/stores/auth.store";
import { useData } from "../../dashboard/stores/dashboard.store";
import { moduleMap, departments, vietnamToday } from "../../../shared/domain";
import { RecruitmentReports } from "../components/RecruitmentReports";
import { reportDate } from "../lib/recruitment-report";
import { PageHead } from "../../../components/PageHead";
import { exportCsv } from "../../../lib/export-csv";
import { Loading } from "../../../components/ui/Loading";
import { Stat } from "../../../components/StatCard";
import { Empty } from "../../../components/ui/Empty";
import { reportPeriod, type ReportPreset } from "../lib/report-period";

export function Reports() {
  const { user, permissions } = useAuth();
  const access = (module: string) => hasAccess({ user, permissions }, module);
  const { records: allRecords, loading, error, load } = useData();
  const records = allRecords.filter((record) => access(record.module));
  const [from, setFrom] = useState(() => `${vietnamToday().slice(0, 7)}-01`);
  const [to, setTo] = useState(vietnamToday);
  const [view, setView] = useState<"reports" | "overview">("reports");
  const [preset, setPreset] = useState<ReportPreset | null>("month");
  const invalidDates = !from || !to || from > to;
  const filtered = invalidDates
    ? []
    : records.filter(
        (record) =>
          reportDate(record.createdAt) >= from && reportDate(record.createdAt) <= to,
      );
  const candidates = filtered.filter((record) => record.module === "candidates");
  const onboarding = filtered.filter((record) => record.module === "onboarding");
  const sources = [
    ...new Set(candidates.map((record) => record.data.source || "Chưa xác định")),
  ]
    .map((source) => ({
      name: source,
      count: candidates.filter(
        (record) => (record.data.source || "Chưa xác định") === source,
      ).length,
    }))
    .sort(
      (a, b) => b.count - a.count || String(a.name).localeCompare(String(b.name), "vi"),
    );
  const byDept = [
    ...new Set([
      ...departments,
      ...filtered.map((record) => record.data.department).filter(Boolean),
    ]),
  ].map((department) => ({
    department,
    candidates: candidates.filter((record) => record.data.department === department)
      .length,
    offers: filtered.filter(
      (record) =>
        record.module === "offers" &&
        record.data.department === department &&
        record.status === "Được chấp nhận",
    ).length,
    onboarding: onboarding.filter((record) => record.data.department === department)
      .length,
  }));
  const presets: Array<[ReportPreset, string]> = [
    ["month", "Tháng này"],
    ["previous-month", "Tháng trước"],
    ["quarter", "Quý này"],
  ];
  return (
    <div className="reports-page">
      <PageHead
        eyebrow="DỮ LIỆU & HIỆU QUẢ"
        title="Báo cáo & thống kê"
        description="Theo dõi tuyển dụng, tổng hợp kết quả và xuất báo cáo theo kỳ."
      >
        <button className="btn" disabled={loading} onClick={() => void load()}>
          <RefreshCw size={16} className={loading ? "spin" : ""} /> Làm mới
        </button>
        {access("candidates") && (
          <button
            className="btn"
            disabled={loading || invalidDates}
            onClick={() => exportCsv(candidates, moduleMap.candidates)}
          >
            <Download size={16} /> Xuất ứng viên
          </button>
        )}
      </PageHead>
      <section className="reports-period" aria-label="Kỳ báo cáo">
        <div className="reports-period-heading">
          <span className="reports-section-icon">
            <CalendarRange size={21} />
          </span>
          <div>
            <h2>Kỳ báo cáo</h2>
            <p>Theo ngày tiếp nhận hồ sơ</p>
          </div>
        </div>
        <div className="reports-presets" aria-label="Chọn nhanh kỳ báo cáo">
          {presets.map(([key, label]) => {
            const period = reportPeriod(key);
            const active = key === preset;
            return (
              <button
                key={key}
                type="button"
                aria-pressed={active}
                className={active ? "selected" : ""}
                onClick={() => {
                  setPreset(key);
                  setFrom(period.from);
                  setTo(period.to);
                }}
              >
                {label}
              </button>
            );
          })}
        </div>
        <div className="reports-date-inputs">
          <label>
            Từ ngày
            <input
              aria-label="Từ ngày"
              type="date"
              value={from}
              max={to || undefined}
              onChange={(event) => {
                setFrom(event.target.value);
                setPreset(null);
              }}
            />
          </label>
          <span className="reports-date-separator" aria-hidden="true">
            —
          </span>
          <label>
            Đến ngày
            <input
              aria-label="Đến ngày"
              type="date"
              value={to}
              min={from || undefined}
              onChange={(event) => {
                setTo(event.target.value);
                setPreset(null);
              }}
            />
          </label>
        </div>
      </section>
      {invalidDates && (
        <p className="error-box reports-date-error" role="alert">
          Chọn khoảng ngày hợp lệ để lập báo cáo.
        </p>
      )}
      {loading && !records.length ? (
        <Loading />
      ) : error ? (
        <div className="error-box" role="alert">
          {error}
        </div>
      ) : (
        <>
          <div className="stats-grid reports-stats">
            {access("candidates") && (
              <Stat
                label="Hồ sơ tiếp nhận"
                value={candidates.length}
                icon={Users}
                note="Ứng viên mới trong kỳ"
              />
            )}
            {access("interviews") && (
              <Stat
                label="Phỏng vấn hoàn thành"
                value={
                  filtered.filter(
                    (record) =>
                      record.module === "interviews" && record.status === "Đã hoàn thành",
                  ).length
                }
                icon={CalendarDays}
                note="Lịch phỏng vấn đã hoàn tất"
                color="purple"
              />
            )}
            {access("offers") && (
              <Stat
                label="Offer được duyệt"
                value={
                  filtered.filter(
                    (record) =>
                      record.module === "offers" && record.status === "Được chấp nhận",
                  ).length
                }
                icon={BriefcaseBusiness}
                note="Được giám đốc phê duyệt"
                color="teal"
              />
            )}
            {access("onboarding") && (
              <Stat
                label="Hội nhập hoàn thành"
                value={
                  onboarding.filter((record) => record.status === "Kết thúc hội nhập")
                    .length
                }
                icon={GraduationCap}
                note={`Trong ${onboarding.length} kế hoạch hội nhập của kỳ`}
                color="orange"
              />
            )}
          </div>
          <div className="reports-view-tabs" role="tablist" aria-label="Nội dung báo cáo">
            <button
              id="reports-detail-tab"
              role="tab"
              aria-selected={view === "reports"}
              aria-controls="reports-detail-panel"
              onClick={() => setView("reports")}
            >
              <FileBarChart2 size={18} /> Báo cáo tuyển dụng
            </button>
            <button
              id="reports-overview-tab"
              role="tab"
              aria-selected={view === "overview"}
              aria-controls="reports-overview-panel"
              onClick={() => setView("overview")}
            >
              <ChartNoAxesCombined size={18} /> Tổng quan dữ liệu
            </button>
          </div>
          <div
            id="reports-detail-panel"
            role="tabpanel"
            aria-labelledby="reports-detail-tab"
            hidden={view !== "reports"}
          >
            <RecruitmentReports
              records={records}
              from={from}
              to={to}
              author={user?.name || ""}
              unit={user?.department || ""}
              access={access}
            />
          </div>
          {view === "overview" && (
            <div
              id="reports-overview-panel"
              role="tabpanel"
              aria-labelledby="reports-overview-tab"
              className="reports-overview-grid"
            >
              {access("candidates") && (
                <section className="panel reports-source-panel">
                  <div className="panel-head">
                    <div className="reports-panel-title">
                      <span className="reports-section-icon">
                        <ChartNoAxesCombined size={20} />
                      </span>
                      <div>
                        <h2>Nguồn ứng viên</h2>
                        <p>Phân bổ {candidates.length} hồ sơ tiếp nhận trong kỳ</p>
                      </div>
                    </div>
                    <span className="reports-count-chip">{sources.length} nguồn</span>
                  </div>
                  {sources.length ? (
                    <div className="reports-source-list">
                      {sources.map((source, index) => {
                        const percent = Math.round(
                          (source.count / candidates.length) * 100,
                        );
                        return (
                          <div className="reports-source-item" key={source.name}>
                            <div>
                              <span>
                                <i className={`reports-source-dot tone-${index % 5}`} />
                                {source.name}
                              </span>
                              <strong>
                                {source.count}
                                <small> hồ sơ · {percent}%</small>
                              </strong>
                            </div>
                            <div
                              className="reports-source-track"
                              role="meter"
                              aria-label={`Tỷ trọng nguồn ${source.name}`}
                              aria-valuemin={0}
                              aria-valuemax={100}
                              aria-valuenow={percent}
                            >
                              <span
                                className={`tone-${index % 5}`}
                                style={{ width: `${percent}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <Empty
                      message="Chưa có hồ sơ trong kỳ"
                      hint="Thử chọn một khoảng thời gian khác."
                    />
                  )}
                </section>
              )}
              <section className="panel reports-department-panel">
                <div className="panel-head">
                  <div className="reports-panel-title">
                    <span className="reports-section-icon">
                      <Layers size={20} />
                    </span>
                    <div>
                      <h2>Tuyển dụng theo phòng ban</h2>
                      <p>Đối chiếu hồ sơ, offer và kế hoạch hội nhập</p>
                    </div>
                  </div>
                </div>
                <div className="table-scroll">
                  <table className="reports-department-table">
                    <thead>
                      <tr>
                        <th>Phòng ban</th>
                        {access("candidates") && <th>Hồ sơ</th>}
                        {access("offers") && <th>Offer duyệt</th>}
                        {access("onboarding") && <th>Hội nhập</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {byDept.map((department) => (
                        <tr key={department.department}>
                          <td>{department.department}</td>
                          {access("candidates") && <td>{department.candidates}</td>}
                          {access("offers") && <td>{department.offers}</td>}
                          {access("onboarding") && <td>{department.onboarding}</td>}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}
        </>
      )}
    </div>
  );
}
