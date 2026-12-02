import { matchesRecordSearch } from "../lib/search";
import { cellValue } from "../lib/cell-value";
export { cellValue } from "../lib/cell-value";
import { matchesRecordStatus, upcomingInterviewFilter } from "../lib/display-status";
import { recordDepartments } from "../lib/record-departments";
import { screeningRecommendation } from "../../../shared/policies/ai-screening";
import { useEffect, useState, useMemo, useRef } from "react";
import { Link, useLocation } from "react-router-dom";
import { hasAccess } from "../../../lib/access";
import {
  FileText,
  CalendarDays,
  BriefcaseBusiness,
  Search,
  ChevronRight,
  ChevronLeft,
  Plus,
  X,
  Download,
  Printer,
  Building2,
  Trash2,
  Pencil,
  RefreshCw,
  Eye,
  LayoutList,
  LayoutGrid,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  RotateCcw,
} from "lucide-react";
import { api } from "../../../lib/api";
import { useAuth } from "../../auth/stores/auth.store";
import { useToast } from "../../../stores/toast.store";
import { useData } from "../../dashboard/stores/dashboard.store";
import {
  type Module,
  type RecordItem,
} from "../../../shared/domain";
import { PageHead } from "../../../components/PageHead";
import { exportCsv } from "../../../lib/export-csv";
import { CustomSelect } from "../../../components/ui/CustomSelect";
import { Loading } from "../../../components/ui/Loading";
import { CalendarView } from "../../interviews/components/CalendarView";
import { Empty } from "../../../components/ui/Empty";
import { RecordForm } from "../components/RecordForm";
import { RecordDetail } from "../components/RecordDetail";
import { EvaluationHrReviewModal } from "../../interviews/components/EvaluationHrReviewModal";
import { EvaluationHrConclusion } from "../../interviews/components/EvaluationHrConclusion";
import { Modal } from "../../../components/ui/Modal";
import { ModuleMetrics } from "../components/ModuleMetrics";
import { ModuleCardsGrid } from "../components/ModuleCardsGrid";
import { PrintPreview } from "../../reports/components/PrintPreview";
import {
  planPrintDocument,
  offerPrintDocument,
  type PrintDocument,
} from "../../reports/lib/print-document";

function getColumnTitle(config: Module, k: string): string {
  if (k === "code") return config.key === "tests" ? "Mã bài test" : "Mã định danh";
  if (k === "fileId") return "Tệp đính kèm";
  if (k === "probationState") return "Kết quả thử việc";
  if (k === "offerResponse") return "Phản hồi nhận việc";
  if (k === "status") return "Trạng thái";
  if (k === "progress") return "Tiến độ";
  if (k === "totalScore") return "Tổng điểm (thang 75)";
  const field = config.fields.find((f) => f.key === k);
  if (field?.label) return field.label;
  const standard: Record<string, string> = {
    name: "Tiêu đề / Tên",
    position: "Vị trí tuyển dụng",
    email: "Email",
    approvedAt: "Thời gian phê duyệt",
    approvedBy: "Người phê duyệt",
    department: "Phòng ban",
    endDate: "Hạn nộp / Ngày kết thúc",
    scheduledAt: "Thời gian phỏng vấn",
    interviewer: "Người phỏng vấn",
    salary: "Mức lương",
    quantity: "Số lượng",
    owner: "Người phụ trách",
    version: "Phiên bản",
    level: "Cấp bậc",
    positionIds: "Vị trí áp dụng",
  };
  return standard[k] || k;
}

export function ModulePage({ config }: { config: Module }) {
  const { user, permissions } = useAuth();
  const [rows, setRows] = useState<RecordItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const queryString = useLocation().search;
  const [search, setSearch] = useState(new URLSearchParams(queryString).get("q") || "");
  const [status, setStatus] = useState("all");
  const [department, setDepartment] = useState("all");
  const [documentType, setDocumentType] = useState("all");
  const [position, setPosition] = useState("all");
  const [page, setPage] = useState(1);
  const [edit, setEdit] = useState<RecordItem | null | undefined>(undefined);
  const [detail, setDetail] = useState<RecordItem | null>(null);
  const [hrReview, setHrReview] = useState<RecordItem | null>(null);
  const [deletion, setDeletion] = useState<RecordItem | null>(null);
  const [printDoc, setPrintDoc] = useState<PrintDocument | null>(null);
  const [view, setView] = useState<"list" | "grid" | "calendar">("list");
  const allRecords = useData((s) => s.records);
  const loadVersion = useRef(0);

  // Sorting
  const [sortField, setSortField] = useState<string>("createdAt");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  const show = useToast((s) => s.show);

  const load = async () => {
    const version = ++loadVersion.current;
    try {
      setLoading(true);
      setError("");
      const data = await api<RecordItem[]>(`/records/${config.key}`);
      if (version === loadVersion.current) setRows(data);
    } catch (e) {
      if (version === loadVersion.current) setError((e as Error).message);
    } finally {
      if (version === loadVersion.current) setLoading(false);
    }
  };

  useEffect(() => {
    load();
    setStatus("all");
    setDepartment("all");
    setDocumentType("all");
    setPosition("all");
    setSearch(new URLSearchParams(queryString).get("q") || "");
    setPage(1);
    return () => { loadVersion.current++; };
  }, [config.key]);

  useEffect(() => {
    if (
      config.key !== "candidates" ||
      !rows.some((r) =>
        ["pending", "processing", "retry_wait"].includes(
          r.data.automaticAiReview?.status,
        ),
      )
    )
      return;
    const controller = new AbortController();
    const timer = setInterval(async () => {
      try {
        const updated = await api<RecordItem[]>("/records/candidates", {
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        setRows(updated);
        setDetail((current) =>
          current ? updated.find((r) => r.id === current.id) || current : null,
        );
      } catch {
        /* Keep existing data during transient connection failures. */
      }
    }, 2000);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [config.key, rows]);

  useEffect(() => {
    setSearch(new URLSearchParams(queryString).get("q") || "");
  }, [queryString]);

  const has = (a: string) => user!.role === "ADMIN" || permissions[config.key]?.[a];

  // Filtering
  const filtered = useMemo(() => {
    return rows.filter(
      (r) =>
        matchesRecordSearch(r, search) &&
        matchesRecordStatus(r, status) &&
        (config.key === "documents"
          ? documentType === "all" || r.data.type === documentType
          : department === "all" || recordDepartments(r, allRecords).includes(department)) &&
        (position === "all" ||
          r.data.position === position ||
          r.data.positionIds?.includes(position)),
    );
  }, [rows, search, status, department, documentType, position, config.key, allRecords]);

  // Sorting
  const sorted = useMemo(() => {
    return [...filtered].sort((a, b) => {
      let valA: any = a.data[sortField] ?? (a as any)[sortField] ?? "";
      let valB: any = b.data[sortField] ?? (b as any)[sortField] ?? "";

      if (sortField === "code") {
        valA = a.code;
        valB = b.code;
      } else if (sortField === "status") {
        valA = a.status;
        valB = b.status;
      } else if (sortField === "name") {
        valA = a.data.name || a.code || "";
        valB = b.data.name || b.code || "";
      }

      if (typeof valA === "number" && typeof valB === "number") {
        return sortOrder === "asc" ? valA - valB : valB - valA;
      }

      const strA = String(valA).toLowerCase();
      const strB = String(valB).toLowerCase();
      return sortOrder === "asc"
        ? strA.localeCompare(strB, "vi")
        : strB.localeCompare(strA, "vi");
    });
  }, [filtered, sortField, sortOrder]);

  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortOrder(field === "name" || field === "code" ? "asc" : "desc");
    }
  };

  useEffect(() => setPage(1), [search, status, department, documentType, position]);
  const pageSize = view === "grid" ? 12 : 8;
  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paged = sorted.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const editable = (r: RecordItem) =>
    !(user?.role === "DEPT_MANAGER" && config.key === "onboarding") &&
    (!config.approval || ["Bản nháp", "Yêu cầu chỉnh sửa"].includes(r.status));
  const deletable = (r: RecordItem) =>
    Boolean(has("delete") && (config.key === "offers" || editable(r)));

  const hasActiveFilters =
    search.trim() !== "" ||
    status !== "all" ||
    department !== "all" ||
    documentType !== "all" ||
    position !== "all";

  const handleResetFilters = () => {
    setSearch("");
    setStatus("all");
    setDepartment("all");
    setDocumentType("all");
    setPosition("all");
  };

  const showPositionFilter = [
    "candidates",
    "tests",
    "jobs",
    "interviews",
    "evaluations",
    "jobDescriptions",
    "proposals",
    "positions",
  ].includes(config.key);

  const availablePositions = useMemo(() => {
    if (config.key === "tests") {
      return [...new Set(rows.flatMap((r) => r.data.positionIds || []))].map(
        (id: string) => {
          const row = rows.find((r) => r.data.positionIds?.includes(id));
          const index = row?.data.positionIds.indexOf(id);
          return {
            value: id,
            label: row?.data.positionIdsName?.split(" · ")[index] || id,
          };
        },
      );
    }
    return [...new Set(rows.map((r) => r.data.position).filter(Boolean))].map((p) => ({
      value: p,
      label: p,
    }));
  }, [config.key, rows]);
  const availableDepartments = useMemo(() =>
    [...new Set(rows.flatMap(record => recordDepartments(record, allRecords)))].sort((a, b) => a.localeCompare(b, "vi")),
    [rows, allRecords]);

  return (
    <div className="module-page-redesign">
      <PageHead
        eyebrow={
          ["onboarding", "employeeFiles", "documents"].includes(config.key)
            ? "HỘI NHẬP NHÂN SỰ"
            : "QUẢN LÝ TUYỂN DỤNG & NHÂN SỰ"
        }
        title={config.label}
        description={config.description}
      >
        {config.key === "onboarding" &&
          hasAccess({ user, permissions }, "onboardingEvaluations") && (
            <Link className="btn" to="/onboardingEvaluations">
              Đánh giá hội nhập
            </Link>
          )}
        <button
          className="btn"
          onClick={() => exportCsv(sorted, config)}
          title="Xuất dữ liệu định dạng CSV"
        >
          <Download size={15} />
          Xuất dữ liệu
        </button>
        {has("create") &&
          (config.key !== "evaluations" || user?.role === "DEPT_MANAGER") && (
          <button className="btn primary" onClick={() => setEdit(null)}>
            <Plus size={16} />
            Thêm {config.singular}
          </button>
          )}
      </PageHead>

      {/* Bento KPI Metric Cards Strip */}
      <ModuleMetrics
        config={config}
        rows={rows}
        activeStatus={status}
        onStatusSelect={(s) => setStatus(s)}
      />

      <section className="panel module-main-panel">
        <div className="module-filter-container">
          {/* Top row: View Switcher + Live Result Count + Refresh */}
          <div className="filter-top-bar">
            <div className="view-mode-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={view === "list"}
                className={`view-tab-btn ${view === "list" ? "active" : ""}`}
                onClick={() => setView("list")}
              >
                <LayoutList size={15} />
                <span>Bảng danh sách</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={view === "grid"}
                className={`view-tab-btn ${view === "grid" ? "active" : ""}`}
                onClick={() => setView("grid")}
              >
                <LayoutGrid size={15} />
                <span>Dạng thẻ trực quan</span>
              </button>
              {config.key === "interviews" && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={view === "calendar"}
                  className={`view-tab-btn ${view === "calendar" ? "active" : ""}`}
                  onClick={() => setView("calendar")}
                >
                  <CalendarDays size={15} />
                  <span>Lịch phỏng vấn</span>
                </button>
              )}
            </div>

            <div className="filter-bar-right">
              <span className="results-counter">
                Tìm thấy <strong>{sorted.length}</strong> {config.singular}
              </span>
              <button
                type="button"
                className="icon-btn refresh-btn"
                onClick={load}
                aria-label="Tải lại dữ liệu"
                title="Làm mới danh sách"
                disabled={loading}
              >
                <RefreshCw size={15} className={loading ? "spin-animation" : ""} />
              </button>
            </div>
          </div>

          {/* Main Filter Row: Search Input + Status + Position + Department + Reset */}
          <div className="filter-controls-row">
            <div className="module-search-box">
              <Search size={16} className="search-icon" />
              <input
                type="text"
                placeholder={`Tìm kiếm ${config.singular}…`}
                aria-label={`Tìm kiếm ${config.singular}`}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search && (
                <button
                  type="button"
                  className="clear-search-btn"
                  onClick={() => setSearch("")}
                  aria-label="Xóa từ khóa tìm kiếm"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div className="filter-select-wrapper">
              <CustomSelect
                ariaLabel="Lọc trạng thái"
                className="filter-select-custom"
                value={status}
                onChange={setStatus}
                options={[
                  { value: "all", label: "Tất cả trạng thái" },
                  ...(config.key === "interviews" ? [{ value: upcomingInterviewFilter, label: "Sắp tới / Đã mời" }] : []),
                  ...(config.states
                    ?.filter(
                      (s) =>
                        !(
                          user?.role === "HR" &&
                          config.key === "proposals" &&
                          s === "Bản nháp"
                        ),
                    )
                    .map((s) => ({ value: s, label: s })) || []),
                  ...(config.key === "evaluations"
                    ? ["Phù hợp", "Cân nhắc", "Chưa phù hợp"].map((value) => ({
                        value,
                        label: value,
                      }))
                    : []),
                ]}
              />
            </div>

            {showPositionFilter && availablePositions.length > 0 && (
              <div className="filter-select-wrapper">
                <CustomSelect
                  ariaLabel="Lọc vị trí"
                  className="filter-select-custom"
                  icon={BriefcaseBusiness}
                  value={position}
                  onChange={setPosition}
                  options={[
                    { value: "all", label: "Tất cả vị trí" },
                    ...availablePositions,
                  ]}
                />
              </div>
            )}

            {(config.key === "documents" || availableDepartments.length > 0) && <div className="filter-select-wrapper">
              <CustomSelect
                ariaLabel={
                  config.key === "documents" ? "Lọc loại tài liệu" : "Lọc phòng ban"
                }
                className="filter-select-custom"
                icon={config.key === "documents" ? FileText : Building2}
                value={config.key === "documents" ? documentType : department}
                onChange={config.key === "documents" ? setDocumentType : setDepartment}
                options={
                  config.key === "documents"
                    ? [
                        { value: "all", label: "Tất cả loại tài liệu" },
                        ...(config.fields.find((field) => field.key === "type")
                          ?.options || []).map((type) => ({ value: type, label: type })),
                      ]
                    : [
                        { value: "all", label: "Tất cả phòng ban" },
                        ...availableDepartments.map((d) => ({ value: d, label: d })),
                      ]
                }
              />
            </div>}

            {hasActiveFilters && (
              <button
                type="button"
                className="reset-filters-btn"
                onClick={handleResetFilters}
                title="Xóa tất cả bộ lọc"
              >
                <RotateCcw size={14} />
                <span>Đặt lại</span>
              </button>
            )}
          </div>
        </div>

        {/* Content Area */}
        {loading ? (
          <Loading />
        ) : error ? (
          <div className="error-box">
            <span>{error}</span>
            <button className="btn" onClick={load}>
              Thử lại
            </button>
          </div>
        ) : view === "calendar" && config.key === "interviews" ? (
          <CalendarView rows={sorted} onClick={setDetail} />
        ) : view === "grid" && sorted.length > 0 ? (
          <>
            <ModuleCardsGrid
              config={config}
              records={paged}
              onView={setDetail}
              onHrReview={
                config.key === "evaluations" && user?.role === "HR"
                  ? setHrReview
                  : undefined
              }
              onEdit={setEdit}
              onDelete={setDeletion}
              canEdit={(r) => Boolean(has("edit") && editable(r))}
              canDelete={deletable}
              onPrint={
                ["plans", "offers"].includes(config.key) && has("view")
                  ? (r) =>
                      setPrintDoc(
                        config.key === "plans"
                          ? planPrintDocument(r, allRecords)
                          : offerPrintDocument(r),
                      )
                  : undefined
              }
            />
            <div className="pagination">
              <span className="pagination-info">
                Hiển thị {(currentPage - 1) * pageSize + 1}–
                {Math.min(currentPage * pageSize, sorted.length)} trên {sorted.length}{" "}
                {config.singular}
              </span>
              <div className="pagination-controls">
                <button
                  className="icon-btn"
                  aria-label="Trang trước"
                  disabled={currentPage === 1}
                  onClick={() => setPage(currentPage - 1)}
                >
                  <ChevronLeft size={16} />
                </button>
                {Array.from({ length: totalPages }, (_, i) => (
                  <button
                    className={`page-number ${currentPage === i + 1 ? "active" : ""}`}
                    key={i}
                    onClick={() => setPage(i + 1)}
                  >
                    {i + 1}
                  </button>
                ))}
                <button
                  className="icon-btn"
                  aria-label="Trang sau"
                  disabled={currentPage === totalPages}
                  onClick={() => setPage(currentPage + 1)}
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          </>
        ) : sorted.length > 0 ? (
          <>
            <div className="table-scroll">
              <table className="module-table smart-data-table">
                <thead>
                  <tr>
                    {config.columns.map((k) => (
                      <th
                        key={k}
                        className="sortable-th"
                        onClick={() => handleSort(k)}
                        role="button"
                        tabIndex={0}
                        title={`Sắp xếp theo ${getColumnTitle(config, k)}`}
                      >
                        <div className="th-flex">
                          <span>{getColumnTitle(config, k)}</span>
                          <span className="th-sort-indicator">
                            {sortField === k ? (
                              sortOrder === "asc" ? (
                                <ArrowUp size={13} className="sort-active" />
                              ) : (
                                <ArrowDown size={13} className="sort-active" />
                              )
                            ) : (
                              <ArrowUpDown size={12} className="sort-idle" />
                            )}
                          </span>
                        </div>
                      </th>
                    ))}
                    {config.key === "candidates" && <th>Jev AI tự động sàng lọc</th>}
                    <th className="actions-cell">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {paged.map((r) => (
                    <tr key={r.id} className={r.duplicate ? "duplicate-row" : ""}>
                      {config.columns.map((k) => (
                        <td key={k}>
                          {k === "name" ? (
                            <button
                              type="button"
                              className="row-name-btn"
                              onClick={() => setDetail(r)}
                              title="Xem chi tiết"
                            >
                              {cellValue(r, k)}
                            </button>
                          ) : k === "code" ? (
                            <span className="cell-code-tag">{cellValue(r, k)}</span>
                          ) : (
                            cellValue(r, k)
                          )}
                          {config.key === "evaluations" && k === "name" && (
                            <EvaluationHrConclusion decision={r.data.hrReviewDecision} compact />
                          )}
                        </td>
                      ))}
                      {config.key === "candidates" && (
                        <td>
                          {r.data.aiReview
                            ? (() => {
                                const result = screeningRecommendation(
                                  r.data.aiReview.items || [],
                                );
                                return (
                                  <>
                                    <b>
                                      {result.status === "propose_rejection"
                                        ? "Đề xuất loại — chờ HR xác minh"
                                        : result.status === "documented"
                                          ? "Có bằng chứng đáp ứng JD"
                                          : "Cần kiểm tra thêm"}
                                    </b>
                                    <p>
                                      {r.data.aiReview.evidenceCoveragePercent ?? "—"}%
                                      tiêu chí có bằng chứng
                                    </p>
                                  </>
                                );
                              })()
                            : ["pending", "processing", "retry_wait"].includes(
                                  r.data.automaticAiReview?.status,
                                )
                              ? r.data.automaticAiReview.status === "retry_wait"
                                ? `Đang chờ dịch vụ AI — tự thử lại (${r.data.automaticAiReview.attempts}/5)`
                                : "Đang tự động đọc và đối chiếu CV…"
                              : r.data.automaticAiReview
                                ? r.data.automaticAiReview.reason === "cv_ocr_failed"
                                  ? "Chưa đọc được CV ảnh — dịch vụ OCR không khả dụng"
                                  : r.data.automaticAiReview.reason ===
                                      "unsupported_cv_format"
                                    ? "Định dạng CV chưa đọc được"
                                    : "Cần kiểm tra — AI chưa hoàn tất"
                                : "Hồ sơ cũ chưa có kết quả AI"}
                        </td>
                      )}
                      <td className="actions-cell">
                        <div className="row-actions">
                          <button
                            type="button"
                            className="icon-btn"
                            aria-label={`Xem ${r.code}`}
                            title="Xem chi tiết"
                            onClick={() => setDetail(r)}
                          >
                            <Eye size={16} />
                          </button>
                          {r.data.fileId && (
                            <>
                              <a
                                className={
                                  config.key === "documents" ? "btn btn-sm" : "icon-btn"
                                }
                                href={`/api/files/${r.data.fileId}`}
                                download
                                target="_blank"
                                rel="noreferrer"
                                title={
                                  config.key === "tests"
                                    ? "Tải xuống bài test"
                                    : "Tải xuống tệp"
                                }
                                aria-label={`Tải xuống ${r.code}`}
                              >
                                <Download size={15} />
                                {config.key === "documents" && <span>Tải xuống</span>}
                              </a>
                              <button
                                type="button"
                                className="icon-btn"
                                title={config.key === "tests" ? "In bài test" : "In tệp"}
                                aria-label={`In ${r.code}`}
                                onClick={() => {
                                  const win = window.open(
                                    `/api/files/${r.data.fileId}?inline=1`,
                                    "_blank",
                                  );
                                  if (win) {
                                    win.focus();
                                    win.addEventListener?.("load", () => {
                                      try {
                                        win.print();
                                      } catch {
                                        // PDF viewer has its own print action
                                      }
                                    });
                                  }
                                }}
                              >
                                <Printer size={15} />
                              </button>
                            </>
                          )}
                          {config.key === "documents" && !r.data.fileId && (
                            <button
                              type="button"
                              className="btn btn-sm"
                              disabled
                              title="Chưa có file đính kèm"
                              aria-label={`Tải xuống ${r.code}`}
                            >
                              <Download size={15} /> Tải xuống
                            </button>
                          )}
                          {config.key === "evaluations" && user?.role === "HR" && !r.data.hrReviewDecision && (
                            <button
                              type="button"
                              className="btn btn-sm primary hr-review-button"
                              onClick={() => setHrReview(r)}
                            >
                              Kết luận
                            </button>
                          )}
                          {config.key === "plans" && has("view") && (
                            <button
                              type="button"
                              className="icon-btn"
                              aria-label={`Xem trước bản in ${r.code}`}
                              title="Xem trước bản in kế hoạch tuyển dụng"
                              onClick={() =>
                                setPrintDoc(planPrintDocument(r, allRecords))
                              }
                            >
                              <Printer size={15} />
                            </button>
                          )}
                          {config.key === "offers" && has("view") && (
                            <button
                              type="button"
                              className="icon-btn"
                              aria-label={`Xem trước bản in ${r.code}`}
                              title="Xem trước bản in đề xuất offer"
                              onClick={() => setPrintDoc(offerPrintDocument(r))}
                            >
                              <Printer size={15} />
                            </button>
                          )}
                          {has("edit") && editable(r) && (
                            <button
                              type="button"
                              className="icon-btn"
                              aria-label={`Sửa ${r.code}`}
                              title="Chỉnh sửa"
                              onClick={() => setEdit(r)}
                            >
                              <Pencil size={15} />
                            </button>
                          )}
                          {deletable(r) && (
                            <button
                              type="button"
                              className="icon-btn danger"
                              aria-label={`Xóa ${r.code}`}
                              title="Xóa bản ghi"
                              onClick={() => setDeletion(r)}
                            >
                              <Trash2 size={15} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="pagination">
              <span className="pagination-info">
                Hiển thị {(currentPage - 1) * pageSize + 1}–
                {Math.min(currentPage * pageSize, sorted.length)} trên {sorted.length}{" "}
                {config.singular}
              </span>
              <div className="pagination-controls">
                <button
                  className="icon-btn"
                  aria-label="Trang trước"
                  disabled={currentPage === 1}
                  onClick={() => setPage(currentPage - 1)}
                >
                  <ChevronLeft size={16} />
                </button>
                {Array.from({ length: totalPages }, (_, i) => (
                  <button
                    className={`page-number ${currentPage === i + 1 ? "active" : ""}`}
                    key={i}
                    onClick={() => setPage(i + 1)}
                  >
                    {i + 1}
                  </button>
                ))}
                <button
                  className="icon-btn"
                  aria-label="Trang sau"
                  disabled={currentPage === totalPages}
                  onClick={() => setPage(currentPage + 1)}
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="module-empty-wrapper">
            <Empty
              message="Không tìm thấy kết quả"
              hint="Thử thay đổi bộ lọc hoặc thêm dữ liệu mới."
            />
            {hasActiveFilters && (
              <button
                type="button"
                className="btn primary-outline reset-empty-btn"
                onClick={handleResetFilters}
              >
                <RotateCcw size={14} />
                Xóa bộ lọc để xem tất cả
              </button>
            )}
          </div>
        )}
      </section>

      {/* Record Edit/Create Form Modal */}
      {edit !== undefined && (
        <RecordForm
          config={config}
          record={edit || undefined}
          onClose={() => setEdit(undefined)}
          onSaved={() => {
            setEdit(undefined);
            load();
            useData.getState().load();
          }}
        />
      )}

      {/* Record Detail Modal */}
      {hrReview && config.key === "evaluations" && user?.role === "HR" && (
        <EvaluationHrReviewModal
          record={hrReview}
          onClose={() => setHrReview(null)}
          onSaved={() => {
            setHrReview(null);
            load();
            useData.getState().load();
          }}
        />
      )}
      {detail && (
        <RecordDetail
          record={detail}
          onRecordUpdated={(updated) => {
            setDetail(updated);
            load();
            useData.getState().load();
          }}
          config={config}
          onClose={() => setDetail(null)}
          onChanged={() => {
            setDetail(null);
            load();
            useData.getState().load();
          }}
          onEdit={() => {
            setEdit(detail);
            setDetail(null);
          }}
        />
      )}

      {/* Delete / Deactivate Confirmation Modal */}
      <Modal
        open={!!deletion}
        onClose={() => setDeletion(null)}
        title={config.key === "users" ? "Khóa tài khoản?" : "Xóa dữ liệu?"}
      >
        <div className="modal-body">
          <p>
            Bạn có chắc muốn {config.key === "users" ? "khóa" : "xóa"}{" "}
            <strong>{deletion?.data.name || deletion?.code}</strong>?
          </p>
          <div className="notice">
            {config.key === "users"
              ? "Tài khoản bị khóa sẽ không thể đăng nhập."
              : "Thao tác này không thể hoàn tác. Dữ liệu đang được tham chiếu không thể xóa."}
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn" onClick={() => setDeletion(null)}>
            Hủy
          </button>
          <button
            className="btn destructive"
            onClick={async () => {
              try {
                await api(`/records/${config.key}/${deletion!.id}`, {
                  method: "DELETE",
                });
                show("Đã xử lý dữ liệu.");
                 setDeletion(null);
                 load();
                 useData.getState().load();
              } catch (e) {
                show((e as Error).message, "error");
              }
            }}
          >
            Xác nhận {config.key === "users" ? "khóa" : "xóa"}
          </button>
        </div>
      </Modal>

      {/* Print Preview Modal */}
      {printDoc && (
        <PrintPreview
          document={printDoc}
          onClose={() => setPrintDoc(null)}
        />
      )}
    </div>
  );
}
