import { useEffect, useState, useMemo } from "react";
import { useLocation } from "react-router-dom";
import { Download, Plus } from "lucide-react";
import { api } from "../../../lib/api";
import { useAuth } from "../../auth/stores/auth.store";
import { useToast } from "../../../stores/toast.store";
import { useData } from "../../dashboard/stores/dashboard.store";
import { candidates as candidatesConfig } from "../../../shared/modules/candidates";
import type { RecordItem } from "../../../shared/domain";
import { PageHead } from "../../../components/PageHead";
import { Loading } from "../../../components/ui/Loading";
import { Modal } from "../../../components/ui/Modal";
import { exportCsv } from "../../../lib/export-csv";
import { CandidateDetailModal } from "../components/CandidateDetailModal";
import { CandidateFormModal } from "../components/CandidateFormModal";
import { CandidatesMetrics } from "../components/CandidatesMetrics";
import { CandidatesFilterBar } from "../components/CandidatesFilterBar";
import { CandidatesTable } from "../components/CandidatesTable";
import { CandidatesKanban } from "../components/CandidatesKanban";
import { CandidatesSkillsMatcher } from "../components/CandidatesSkillsMatcher";
import { CandidatesAiRadar } from "../components/CandidatesAiRadar";
import {
  calculateCandidateStats,
  filterAndSortCandidates,
} from "../lib/candidate-helpers";
import type { CandidateFilterState, SortField, SortOrder, ViewMode } from "../types";

export function CandidatesPage() {
  const { user, permissions } = useAuth();
  const showToast = useToast((s) => s.show);
  const location = useLocation();

  const [rows, setRows] = useState<RecordItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Navigation & View Mode
  const [viewMode, setViewMode] = useState<ViewMode>("table");

  // Sorting
  const [sortField, setSortField] = useState<SortField>("createdAt");
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");

  // Modals state
  const [detail, setDetail] = useState<RecordItem | null>(null);
  const [edit, setEdit] = useState<RecordItem | null | undefined>(undefined);
  const [deletion, setDeletion] = useState<RecordItem | null>(null);

  // Filters state
  const queryParam = new URLSearchParams(location.search).get("q") || "";
  const [filters, setFilters] = useState<CandidateFilterState>({
    search: queryParam,
    status: "all",
    position: "all",
    department: "all",
    source: "all",
    fitScore: "all",
    aiStatus: "all",
    onlyDuplicates: false,
    selectedSkills: [],
    minSkillMatch: 0,
  });

  const canEdit = Boolean(user?.role === "ADMIN" || permissions.candidates?.edit);
  const canDelete = Boolean(user?.role === "ADMIN" || permissions.candidates?.delete);
  const canCreate = Boolean(user?.role === "ADMIN" || permissions.candidates?.create);

  const load = async () => {
    try {
      setLoading(true);
      setError("");
      const data = await api<RecordItem[]>("/records/candidates");
      setRows(data);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  // Sync search with query param
  useEffect(() => {
    const q = new URLSearchParams(location.search).get("q") || "";
    if (q !== filters.search) {
      setFilters((prev) => ({ ...prev, search: q }));
    }
  }, [location.search]);

  // Auto-poll if any candidate has AI screening in progress
  useEffect(() => {
    const hasActiveAi = rows.some((r) =>
      ["pending", "processing", "retry_wait"].includes(r.data.automaticAiReview?.status),
    );
    if (!hasActiveAi) return;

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
        // keep old data on transient error
      }
    }, 2000);

    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [rows]);

  // Distinct values for filter dropdowns
  const positions = useMemo(() => {
    const set = new Set<string>();
    for (const r of rows) {
      if (r.data.position) set.add(r.data.position);
    }
    return Array.from(set).sort();
  }, [rows]);

  const sources = useMemo(() => {
    const set = new Set<string>(
      candidatesConfig.fields.find((field) => field.key === "source")?.options || [],
    );
    for (const r of rows) {
      if (r.data.source) set.add(r.data.source);
    }
    return Array.from(set).sort();
  }, [rows]);

  const candidateStatuses = candidatesConfig.states || [];

  // Filtered and Sorted candidates list
  const filteredCandidates = useMemo(() => {
    return filterAndSortCandidates(rows, filters, sortField, sortOrder);
  }, [rows, filters, sortField, sortOrder]);

  // Overall Statistics for Bento Strip
  const stats = useMemo(() => {
    return calculateCandidateStats(rows);
  }, [rows]);

  // Handle Sort
  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortOrder(field === "name" || field === "code" ? "asc" : "desc");
    }
  };

  // Quick inline status update
  const handleUpdateStatus = async (candidate: RecordItem, newStatus: string) => {
    if (candidate.status === newStatus) return;
    try {
      await api(`/records/candidates/${candidate.id}`, {
        method: "PUT",
        body: JSON.stringify({
          data: candidate.data,
          status: newStatus,
          version: candidate.version,
        }),
      });
      showToast(`Đã chuyển trạng thái sang "${newStatus}"`);
      await load();
      useData.getState().load();
    } catch (e) {
      showToast((e as Error).message, "error");
    }
  };

  const handleResetFilters = () => {
    setFilters({
      search: "",
      status: "all",
      position: "all",
      department: "all",
      source: "all",
      fitScore: "all",
      aiStatus: "all",
      onlyDuplicates: false,
      selectedSkills: [],
      minSkillMatch: 0,
    });
  };

  return (
    <div className="candidates-redesign-root">
      {/* Page Header */}
      <PageHead
        eyebrow="QUẢN LÝ TUYỂN DỤNG & NHÂN TÀI"
        title="Hồ sơ ứng viên (Skills-First ATS)"
        description="Quản lý phễu tuyển dụng, sàng lọc CV theo kỹ năng thực tế, đối chiếu bằng chứng qua Jev AI và theo dõi hành trình ứng viên."
      >
        <button
          className="btn"
          onClick={() => exportCsv(filteredCandidates, candidatesConfig)}
          title="Xuất danh sách ứng viên ra định dạng CSV"
        >
          <Download size={16} />
          <span>Xuất dữ liệu</span>
        </button>

        {canCreate && (
          <button
            className="btn primary"
            onClick={() => setEdit(null)}
            title="Thêm hồ sơ ứng viên mới"
          >
            <Plus size={16} />
            <span>Thêm ứng viên</span>
          </button>
        )}
      </PageHead>

      {/* Bento KPI Metric Cards Strip */}
      <CandidatesMetrics
        stats={stats}
        activeFilter={{
          status: filters.status,
          onlyDuplicates: filters.onlyDuplicates,
          aiStatus: filters.aiStatus,
        }}
        onFilterChange={(update: Partial<CandidateFilterState>) =>
          setFilters((prev) => ({ ...prev, ...update }))
        }
      />

      {/* Main Panel Content */}
      <section className="panel candidate-main-panel">
        {/* Comprehensive Filter and Search Bar */}
        <CandidatesFilterBar
          filters={filters}
          onChange={(update) => setFilters((prev) => ({ ...prev, ...update }))}
          onReset={handleResetFilters}
          viewMode={viewMode}
          onViewChange={setViewMode}
          positions={positions}
          sources={sources}
          statuses={candidateStatuses}
          onRefresh={load}
          loading={loading}
          totalResults={filteredCandidates.length}
        />

        {/* Content depending on viewMode */}
        {loading && !rows.length ? (
          <Loading />
        ) : error ? (
          <div className="error-box">
            <p>{error}</p>
            <button className="btn" onClick={load}>
              Thử lại
            </button>
          </div>
        ) : viewMode === "table" ? (
          <CandidatesTable
            candidates={filteredCandidates}
            sortField={sortField}
            sortOrder={sortOrder}
            onSort={handleSort}
            onViewCandidate={setDetail}
            onEditCandidate={(c) => setEdit(c)}
            onDeleteCandidate={setDeletion}
            onUpdateStatus={handleUpdateStatus}
            canEdit={canEdit}
            canDelete={canDelete}
          />
        ) : viewMode === "kanban" ? (
          <CandidatesKanban
            candidates={filteredCandidates}
            onViewCandidate={setDetail}
            onEditCandidate={(c) => setEdit(c)}
            onUpdateStatus={handleUpdateStatus}
            canEdit={canEdit}
          />
        ) : viewMode === "skills" ? (
          <CandidatesSkillsMatcher
            candidates={filteredCandidates}
            selectedSkills={filters.selectedSkills}
            onSelectSkills={(skills) =>
              setFilters((prev) => ({ ...prev, selectedSkills: skills }))
            }
            onViewCandidate={setDetail}
            onEditCandidate={(c) => setEdit(c)}
          />
        ) : (
          <CandidatesAiRadar
            candidates={filteredCandidates}
            onViewCandidate={setDetail}
          />
        )}
      </section>

      {/* Detail Modal */}
      {detail && (
        <CandidateDetailModal
          record={detail}
          onClose={() => setDetail(null)}
          onRecordUpdated={(updated) => {
            setDetail(updated);
            load();
            useData.getState().load();
          }}
          onEdit={() => {
            setEdit(detail);
            setDetail(null);
          }}
        />
      )}

      {/* Create / Edit Modal */}
      {edit !== undefined && (
        <CandidateFormModal
          record={edit || undefined}
          onClose={() => setEdit(undefined)}
          onSaved={() => {
            setEdit(undefined);
            load();
            useData.getState().load();
          }}
        />
      )}

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deletion)}
        onClose={() => setDeletion(null)}
        title="Xác nhận xóa hồ sơ ứng viên"
      >
        <div className="modal-body">
          <p>
            Bạn có chắc chắn muốn xóa hồ sơ ứng viên{" "}
            <strong>{deletion?.data.name || deletion?.code}</strong>?
          </p>
          <div className="notice">
            Thao tác này không thể hoàn tác. Dữ liệu liên quan đến lịch phỏng vấn hoặc
            đánh giá của ứng viên sẽ bị ảnh hưởng.
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn" onClick={() => setDeletion(null)}>
            Hủy bỏ
          </button>
          <button
            className="btn destructive"
            onClick={async () => {
              try {
                await api(`/records/candidates/${deletion!.id}`, {
                  method: "DELETE",
                });
                showToast("Đã xóa hồ sơ ứng viên.");
                setDeletion(null);
                load();
              } catch (e) {
                showToast((e as Error).message, "error");
              }
            }}
          >
            Xác nhận xóa
          </button>
        </div>
      </Modal>
    </div>
  );
}
export default CandidatesPage;
