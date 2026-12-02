import { hasAccess } from "../../../lib/access";
import { useState } from "react";
import { Link } from "react-router-dom";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import {
  ClipboardList,
  Users,
  CalendarDays,
  BriefcaseBusiness,
  GraduationCap,
  ChevronRight,
  Plus,
  Clock,
  CheckCircle2,
  ExternalLink,
  Layers,
  ChartNoAxesCombined,
  Building2,
} from "lucide-react";
import { useAuth } from "../../auth/stores/auth.store";
import { useData } from "../stores/dashboard.store";
import {
  moduleMap,
  departments,
  isAcceptedOffer,
  vietnamToday,
} from "../../../shared/domain";
import { PageHead } from "../../../components/PageHead";
import { CustomSelect } from "../../../components/ui/CustomSelect";
import { Loading } from "../../../components/ui/Loading";
import { Stat } from "../../../components/StatCard";
import { Avatar } from "../../../components/ui/Avatar";
import { Fit } from "../../../components/FitScore";
import { Badge } from "../../../components/ui/Badge";
import { Empty } from "../../../components/ui/Empty";
import { RecordForm } from "../../records/components/RecordForm";
import { reportDate, sourceLabel } from "../../reports/lib/recruitment-report";
import { reportPeriod, type ReportPreset } from "../../reports/lib/report-period";

type DashboardPeriod = ReportPreset | "all";

export function Dashboard() {
  const { user, permissions } = useAuth();
  const { records: allRecords, loading, error, load, demo } = useData();
  const access = (module: string, action = "view") =>
    hasAccess({ user, permissions }, module, action);
  const records = allRecords.filter((record) => access(record.module));
  const approvalModules = ["proposals", "plans", "offers"].filter((module) =>
    access(module, "approve"),
  );
  const [period, setPeriod] = useState<DashboardPeriod>("all");
  const [modal, setModal] = useState(false);
  const now = new Date();
  const range = period === "all" ? null : reportPeriod(period, vietnamToday());
  const filtered = range
    ? records.filter((r) => {
        const created = reportDate(r.createdAt);
        return created >= range.from && created <= range.to;
      })
    : records;
  const candidates = filtered.filter((r) => r.module === "candidates");
  const interviews = filtered.filter((r) => r.module === "interviews");
  const offers = filtered.filter((r) => r.module === "offers");
  const onboarding = filtered.filter((r) => r.module === "onboarding");
  const proposals = filtered.filter((r) => r.module === "proposals");
  const plans = filtered.filter((r) => r.module === "plans");
  const jobs = filtered.filter((r) => r.module === "jobs");
  const acceptedOffers = offers.filter(isAcceptedOffer);
  const candidateIds = new Set(candidates.map((r) => r.id));
  const candidateDepartment = new Map(candidates.map((r) => [r.id, r.data.department]));
  const departmentOf = (r: (typeof filtered)[number]) =>
    r.data.department || candidateDepartment.get(r.data.candidateId);
  const linked = (module: string, ok: (r: (typeof filtered)[number]) => boolean) =>
    new Set(
      filtered
        .filter(
          (r) =>
            r.module === module &&
            r.data.candidateId &&
            candidateIds.has(r.data.candidateId) &&
            ok(r),
        )
        .map((r) => r.data.candidateId as string),
    );
  const interviewed = linked(
    "interviews",
    (r) => !["Đã hủy", "Không tham gia"].includes(r.status),
  );
  const evaluated = linked("evaluations", (r) => r.status === "Đã hoàn thành");
  const offered = linked("offers", (r) => !!r.data.offerSentAt);
  const onboarded = linked("onboarding", () => true);
  const today = vietnamToday();
  const officialOnboarding = filtered.filter(
    (r) =>
      r.module === "onboarding" &&
      r.data.candidateId &&
      r.data.probationDecision?.outcome === "official" &&
      reportDate(r.data.probationDecision.effectiveDate) <= today,
  );
  const official = new Set(
    officialOnboarding
      .filter((r) => candidateIds.has(r.data.candidateId))
      .map((r) => r.data.candidateId as string),
  );
  const acceptedCandidates = new Set(
    acceptedOffers
      .filter((r) => candidateIds.has(r.data.candidateId))
      .map((r) => r.data.candidateId as string),
  );
  const pending = records.filter(
    (r) => r.status === "Chờ phê duyệt" && approvalModules.includes(r.module),
  );
  const upcoming = records
    .filter(
      (r) =>
        r.module === "interviews" &&
        !["Đã hoàn thành", "Đã hủy", "Không tham gia"].includes(r.status) &&
        new Date(r.data.scheduledAt) >= new Date(new Date().setHours(0, 0, 0, 0)),
    )
    .sort((a, b) => a.data.scheduledAt.localeCompare(b.data.scheduledAt))
    .slice(0, 3);
  const recent = candidates.slice(0, 5);
  const chart = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - 6 + i);
    return {
      name: `${d.getDate()}/${d.getMonth() + 1}`,
      applications: records.filter(
        (r) =>
          r.module === "candidates" &&
          new Date(r.createdAt).toDateString() === d.toDateString(),
      ).length,
      interviews: records.filter(
        (r) =>
          r.module === "interviews" &&
          new Date(r.data.scheduledAt).toDateString() === d.toDateString(),
      ).length,
    };
  });
  const stages = [
    { name: "Hồ sơ ứng viên", n: candidates.length, color: "#0267b2" },
    { name: "Đã lên lịch phỏng vấn", n: interviewed.size, color: "#2688cf" },
    { name: "Đã đánh giá", n: evaluated.size, color: "#57a5db" },
    { name: "Offer đã gửi", n: offered.size, color: "#7bbde8" },
    { name: "Hội nhập", n: onboarded.size, color: "#a9d5f1" },
    { name: "Chính thức", n: official.size, color: "#c7e2f5" },
  ];
  const sources = [...new Set(candidates.map((r) => sourceLabel(r.data.source)))]
    .map((source) => ({
      name: source,
      count: candidates.filter((r) => sourceLabel(r.data.source) === source).length,
    }))
    .sort(
      (a, b) => b.count - a.count || String(a.name).localeCompare(String(b.name), "vi"),
    );
  const byDepartment = [
    ...new Set([
      ...departments,
      ...filtered.map((r) => r.data.department).filter(Boolean),
    ]),
  ].map((department) => ({
    department,
    candidates: candidates.filter((r) => r.data.department === department).length,
    offers: acceptedOffers.filter((r) => departmentOf(r) === department).length,
    onboarding: filtered.filter(
      (r) => r.module === "onboarding" && departmentOf(r) === department,
    ).length,
    official: officialOnboarding.filter((r) => departmentOf(r) === department).length,
  }));
  return (
    <div className="reports-page">
      <PageHead
        eyebrow="TỔNG QUAN TUYỂN DỤNG"
        title={`Chào ${user!.name.split(" ").slice(-1)[0]}, một ngày tốt lành!`}
        description="Cùng nhìn lại hành trình tìm kiếm và kết nối nhân tài tại VCS."
      >
        <CustomSelect
          className="period-select-custom"
          value={period}
          onChange={(value) => setPeriod(value as DashboardPeriod)}
          icon={CalendarDays}
          options={[
            { value: "all", label: "Tất cả thời gian" },
            {
              value: "month",
              label: `Tháng ${now.getMonth() + 1}, ${now.getFullYear()}`,
            },
            { value: "previous-month", label: "Tháng trước" },
            {
              value: "quarter",
              label: `Quý ${Math.floor(now.getMonth() / 3) + 1}, ${now.getFullYear()}`,
            },
            { value: "year", label: `Năm ${now.getFullYear()}` },
          ]}
          ariaLabel="Khoảng thời gian"
        />

        {access("candidates", "create") && (
          <button className="btn primary" onClick={() => setModal(true)}>
            <Plus size={17} />
            Thêm ứng viên
          </button>
        )}
      </PageHead>
      {demo && (
        <div className="demo-strip">
          <span>
            <span className="demo-dot" />
            KHÔNG GIAN DEMO
          </span>
          Dữ liệu minh họa · Không phải số liệu nhân sự thực tế
          <Link to="/careers">
            Xem trang tuyển dụng <ExternalLink size={13} />
          </Link>
        </div>
      )}
      {error ? (
        <div className="error-box">
          {error}
          <button className="btn" onClick={load}>
            Thử lại
          </button>
        </div>
      ) : loading ? (
        <Loading />
      ) : (
        <>
          <div className="stats-grid">
            {access("candidates") && (
              <Stat
                label="Tổng hồ sơ ứng viên"
                value={candidates.length}
                icon={Users}
                note={`${candidates.filter((r) => r.status === "Chờ sàng lọc").length} hồ sơ chờ sàng lọc`}
              />
            )}
            {access("interviews") && (
              <Stat
                label="Lịch phỏng vấn"
                value={interviews.length}
                icon={CalendarDays}
                color="purple"
                note={`${interviews.filter((r) => r.status === "Đã hoàn thành").length} cuộc phỏng vấn hoàn thành`}
              />
            )}
            {access("offers") && (
              <Stat
                label="Offer được chấp nhận"
                value={acceptedCandidates.size}
                icon={BriefcaseBusiness}
                color="teal"
                note={`${offers.filter((r) => r.status === "Chờ phê duyệt").length} đề xuất chờ phê duyệt`}
              />
            )}
            {access("onboarding") && (
              <Stat
                label="Nhân sự đang hội nhập"
                value={onboarding.filter((r) => r.status === "Đang hội nhập").length}
                icon={GraduationCap}
                color="orange"
                note={`${onboarding.filter((r) => r.status === "Kết thúc hội nhập").length} nhân sự hoàn tất hội nhập`}
              />
            )}
            {access("proposals") && (
              <Stat
                label="Đề xuất tuyển dụng"
                value={proposals.length}
                icon={ClipboardList}
                note={`${proposals.filter((r) => r.status === "Chờ phê duyệt").length} đề xuất chờ phê duyệt`}
              />
            )}
            {access("plans") && (
              <Stat
                label="Kế hoạch tuyển dụng"
                value={plans.length}
                icon={Layers}
                color="purple"
                note={`${plans.filter((r) => r.status === "Được chấp nhận").length} kế hoạch đã được duyệt`}
              />
            )}
            {access("jobs") && (
              <Stat
                label="Tin đang tuyển"
                value={jobs.filter((r) => r.status === "Đang đăng tuyển").length}
                icon={BriefcaseBusiness}
                color="teal"
                note={`${jobs.length} tin tuyển dụng trong kỳ`}
              />
            )}
            {access("onboarding") && (
              <Stat
                label="Nhân sự chính thức"
                value={official.size}
                icon={CheckCircle2}
                color="orange"
                note={`${filtered.filter((r) => r.module === "onboarding" && r.data.probationDecision?.outcome === "terminated").length} trường hợp chấm dứt thử việc`}
              />
            )}
          </div>
          <div className="dashboard-top">
            {access("candidates") && access("interviews") && (
              <section className="panel trend-panel">
                <div className="panel-head">
                  <div>
                    <h2>Hoạt động tuyển dụng</h2>
                    <p>Hồ sơ và lịch phỏng vấn trong 7 ngày gần nhất</p>
                  </div>
                  <div className="chart-legend">
                    <span>
                      <i className="legend-blue" />
                      Ứng viên
                    </span>
                    <span>
                      <i className="legend-light" />
                      Phỏng vấn
                    </span>
                  </div>
                </div>
                <div className="trend-chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={chart}
                      margin={{ left: -25, right: 12, top: 15, bottom: 0 }}
                    >
                      <defs>
                        <linearGradient id="blueFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#0267b2" stopOpacity={0.2} />
                          <stop offset="100%" stopColor="#0267b2" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid
                        strokeDasharray="4 5"
                        vertical={false}
                        stroke="#e9eef4"
                      />
                      <XAxis
                        dataKey="name"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 12, fill: "#8792a5" }}
                        dy={10}
                      />
                      <YAxis
                        allowDecimals={false}
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 12, fill: "#8792a5" }}
                      />
                      <Tooltip
                        contentStyle={{
                          borderRadius: 10,
                          border: "1px solid #e4e9ef",
                        }}
                      />
                      <Area
                        name="Ứng viên"
                        type="monotone"
                        dataKey="applications"
                        stroke="#0267b2"
                        strokeWidth={3}
                        fill="url(#blueFill)"
                      />
                      <Area
                        name="Phỏng vấn"
                        type="monotone"
                        dataKey="interviews"
                        stroke="#83b9df"
                        strokeDasharray="5 4"
                        strokeWidth={2}
                        fill="transparent"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
                <div className="chart-bottom">
                  <span>
                    <span className="mini-dot" />
                    Dữ liệu cập nhật từ hệ thống
                  </span>
                  {access("reports") && (
                    <Link to="/reports">
                      Xem báo cáo chi tiết <ChevronRight size={14} />
                    </Link>
                  )}
                </div>
              </section>
            )}
            {["candidates", "interviews", "evaluations", "offers", "onboarding"].every(
              (module) => access(module),
            ) && (
              <section className="panel funnel-panel">
                <div className="panel-head">
                  <div>
                    <h2>Hành trình tuyển dụng</h2>
                    <p>Số hồ sơ tại từng bước trong kỳ</p>
                  </div>
                  <Layers size={19} className="muted" />
                </div>
                <div className="funnel">
                  {stages.map((s) => (
                    <div className="funnel-row" key={s.name}>
                      <div>
                        <span>{s.name}</span>
                        <b>{s.n}</b>
                      </div>
                      <div className="funnel-track">
                        <span
                          style={{
                            width: `${Math.min(100, Math.max(3, (s.n / Math.max(1, candidates.length)) * 100))}%`,
                            background: s.color,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
                <div className="funnel-footer">
                  <div className="stat-icon teal">
                    <CheckCircle2 size={18} />
                  </div>
                  <div>
                    <b>
                      {candidates.length
                        ? Math.round((acceptedCandidates.size / candidates.length) * 100)
                        : 0}
                      %
                    </b>
                    <span>Tỷ lệ hồ sơ có offer được chấp nhận</span>
                  </div>
                </div>
              </section>
            )}
          </div>
          <div className="reports-overview-grid dashboard-overview">
            {access("candidates") && (
              <section className="panel reports-source-panel">
                <div className="panel-head">
                  <div className="reports-panel-title">
                    <span className="reports-section-icon">
                      <ChartNoAxesCombined size={20} />
                    </span>
                    <div>
                      <h2>Nguồn ứng viên</h2>
                      <p>Phân bổ {candidates.length} hồ sơ trong kỳ</p>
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
            {(access("candidates") || access("offers") || access("onboarding")) && (
              <section className="panel reports-department-panel">
                <div className="panel-head">
                  <div className="reports-panel-title">
                    <span className="reports-section-icon">
                      <Building2 size={20} />
                    </span>
                    <div>
                      <h2>Tuyển dụng theo phòng ban</h2>
                      <p>Đối chiếu hồ sơ, offer và hội nhập</p>
                    </div>
                  </div>
                </div>
                <div className="table-scroll">
                  <table className="reports-department-table">
                    <thead>
                      <tr>
                        <th>Phòng ban</th>
                        {access("candidates") && <th>Hồ sơ</th>}
                        {access("offers") && <th>Offer chấp nhận</th>}
                        {access("onboarding") && <th>Hội nhập</th>}
                        {access("onboarding") && <th>Chính thức</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {byDepartment.map((department) => (
                        <tr key={department.department}>
                          <td>{department.department}</td>
                          {access("candidates") && <td>{department.candidates}</td>}
                          {access("offers") && <td>{department.offers}</td>}
                          {access("onboarding") && <td>{department.onboarding}</td>}
                          {access("onboarding") && <td>{department.official}</td>}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
          </div>
          <div className="dashboard-bottom">
            {access("candidates") && (
              <section className="panel recent-panel">
                <div className="panel-head">
                  <div>
                    <h2>
                      Ứng viên mới nhất{" "}
                      <span className="number-tag">{candidates.length}</span>
                    </h2>
                    <p>Những nhân tài đang tìm kiếm cơ hội tại VCS</p>
                  </div>
                  <Link to="/candidates" className="small-link">
                    Xem tất cả <ChevronRight size={14} />
                  </Link>
                </div>
                {recent.length ? (
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>Ứng viên</th>
                          <th>Vị trí ứng tuyển</th>
                          <th>Phù hợp</th>
                          <th>Trạng thái</th>
                        </tr>
                      </thead>
                      <tbody>
                        {recent.map((r) => (
                          <tr key={r.id}>
                            <td>
                              <Link
                                to={`/candidates?q=${encodeURIComponent(r.data.name)}`}
                                className="person-cell"
                              >
                                <Avatar name={r.data.name} />
                                <div>
                                  <b>{r.data.name}</b>
                                  <small>{r.code}</small>
                                </div>
                              </Link>
                            </td>
                            <td>
                              <b className="table-position">{r.data.position}</b>
                              <small>{r.data.source}</small>
                            </td>
                            <td>
                              <Fit value={r.data.fit} />
                            </td>
                            <td>
                              <Badge status={r.status} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <Empty />
                )}
              </section>
            )}
            {access("interviews") && (
              <section className="panel upcoming-panel">
                <div className="panel-head">
                  <div>
                    <h2>Lịch phỏng vấn sắp tới</h2>
                    <p>Sẵn sàng cho những cuộc gặp mới</p>
                  </div>
                  <Link to="/interviews" className="icon-btn" aria-label="Xem lịch">
                    <CalendarDays size={18} />
                  </Link>
                </div>
                <div className="interview-list">
                  {upcoming.length ? (
                    upcoming.map((r) => {
                      const d = new Date(r.data.scheduledAt);
                      return (
                        <Link to="/interviews" className="interview-card" key={r.id}>
                          <div className="date-tile">
                            <small>THÁNG {d.getMonth() + 1}</small>
                            <b>{d.getDate()}</b>
                          </div>
                          <div>
                            <b>{r.data.name}</b>
                            <p>{r.data.position}</p>
                            <small>
                              <Clock size={12} />
                              {d.toLocaleTimeString("vi-VN", {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                              <span>·</span>
                              {r.data.round}
                            </small>
                          </div>
                          <ChevronRight size={15} />
                        </Link>
                      );
                    })
                  ) : (
                    <Empty
                      message="Chưa có lịch sắp tới"
                      hint="Tạo lịch tại mục Lịch phỏng vấn."
                    />
                  )}
                </div>
                <Link to="/interviews" className="panel-bottom-link">
                  Xem toàn bộ lịch phỏng vấn <ChevronRight size={15} />
                </Link>
              </section>
            )}
          </div>
          {approvalModules.length > 0 && (
            <section className="approval-banner">
              <div className="approval-icon">
                <ClipboardList size={24} />
              </div>
              <div>
                <h3>{pending.length} hồ sơ đang chờ phê duyệt</h3>
                <p>Kiểm tra đề xuất, kế hoạch và offer để giữ tiến độ tuyển dụng.</p>
              </div>
              <Link
                to={pending.length ? `/${pending[0].module}` : `/${approvalModules[0]}`}
                className="btn"
              >
                Xem danh sách <ChevronRight size={16} />
              </Link>
            </section>
          )}
        </>
      )}
      {modal && access("candidates", "create") && (
        <RecordForm
          config={moduleMap.candidates}
          onClose={() => setModal(false)}
          onSaved={() => {
            setModal(false);
            load();
          }}
        />
      )}
    </div>
  );
}
