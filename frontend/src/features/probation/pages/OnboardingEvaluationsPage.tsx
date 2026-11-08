import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { RefreshCw, Eye, Pencil } from "lucide-react";
import { api } from "../../../lib/api";
import { date } from "../../../lib/format";
import { hasAccess } from "../../../lib/access";
import { PageHead } from "../../../components/PageHead";
import { Loading } from "../../../components/ui/Loading";
import { Empty } from "../../../components/ui/Empty";
import { Modal } from "../../../components/ui/Modal";
import { Badge } from "../../../components/ui/Badge";
import { useAuth } from "../../auth/stores/auth.store";
import { normalizeSearch } from "../../records/lib/search";
import {
  probationState,
  probationHrAssessmentCurrent,
  type RecordItem,
} from "../../../shared/domain";
import { ProbationPanel } from "../components/ProbationPanel";
import {
  onboardingEvaluationStage,
  onboardingEvaluationStages,
} from "../lib/evaluation-stage";

export function OnboardingEvaluationsPage() {
  const { user, permissions } = useAuth();
  const [rows, setRows] = useState<RecordItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const [query, setQuery] = useState("");
  const [stage, setStage] = useState("all");
  const [params, setParams] = useSearchParams();
  const selected = rows.find((row) => row.id === params.get("id"));
  const canEdit = hasAccess({ user, permissions }, "onboarding", "edit");
  const canHR = canEdit && ["HR", "ADMIN"].includes(user!.role);
  const canEvaluate = canEdit && ["DEPT_MANAGER", "ADMIN"].includes(user!.role);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    api<RecordItem[]>("/records/onboarding", { signal: controller.signal })
      .then((result) => {
        if (!controller.signal.aborted) setRows(result);
      })
      .catch((e) => {
        if (!controller.signal.aborted) {
          setRows([]);
          setError(e.message);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [reload]);
  const filtered = rows.filter((row) => {
    const search = normalizeSearch(
      [
        row.code,
        row.data.name,
        row.data.planName,
        row.data.department,
        row.data.position,
      ].join(" "),
    );
    return (
      normalizeSearch(query)
        .split(" ")
        .every((word) => search.includes(word)) &&
      (stage === "all" || onboardingEvaluationStage(row.data) === stage)
    );
  });
  const select = (id: string | null, mode = "view") => {
    const next = new URLSearchParams(params);
    if (id) next.set("id", id);
    else next.delete("id");
    if (id) next.set("mode", mode);
    else next.delete("mode");
    setParams(next);
  };
  return (
    <>
      <PageHead
        eyebrow="HỘI NHẬP NHÂN SỰ"
        title="Đánh giá hội nhập"
        description="Trưởng phòng đánh giá nhân viên mới; HR đối chiếu, nhận xét và ghi nhận kết quả thử việc."
      >
        <button
          className="btn"
          disabled={loading}
          onClick={() => setReload((n) => n + 1)}
        >
          <RefreshCw size={16} /> Tải lại
        </button>
        {hasAccess({ user, permissions }, "onboarding", "create") && (
          <Link className="btn" to="/onboarding">
            Quản lý kế hoạch hội nhập
          </Link>
        )}
      </PageHead>
      <section className="panel onboarding-evaluation-list">
        <div className="report-print-controls">
          <label>
            Tìm nhân viên / kế hoạch
            <input
              aria-label="Tìm nhân viên hội nhập"
              placeholder="Tên, mã kế hoạch, vị trí hoặc phòng ban"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <label>
            Bước đánh giá
            <select
              aria-label="Lọc bước đánh giá hội nhập"
              value={stage}
              onChange={(e) => setStage(e.target.value)}
            >
              <option value="all">Tất cả</option>
              {Object.entries(onboardingEvaluationStages).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p>
          Đánh giá Trưởng phòng và HR được lưu riêng trên từng kế hoạch. Chọn nhân viên để
          mở biểu mẫu và xem kết quả.
        </p>
        {loading ? (
          <Loading />
        ) : error ? (
          <div className="error-box" role="alert">
            {error}
          </div>
        ) : !filtered.length ? (
          <Empty
            message={
              rows.length
                ? "Không có nhân viên phù hợp bộ lọc"
                : "Chưa có kế hoạch hội nhập để đánh giá"
            }
            hint={
              rows.length
                ? "Thử đổi từ khóa hoặc bước đánh giá."
                : "Kế hoạch hội nhập do HR tạo sẽ xuất hiện tại đây. Trưởng phòng xem nhân viên trong phòng ban được phân quyền."
            }
          />
        ) : (
          <>
            <p className="onboarding-evaluation-count">
              {filtered.length} / {rows.length} kế hoạch hội nhập
            </p>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Nhân viên</th>
                    <th>Kế hoạch hội nhập</th>
                    <th>Vị trí / Phòng ban</th>
                    <th>Hạn thử việc</th>
                    <th>Trưởng phòng</th>
                    <th>HR</th>
                    <th>Bước xử lý</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((row) => (
                    <tr key={row.id}>
                      <td>
                        <button className="row-name" onClick={() => select(row.id)}>
                          {row.data.name || row.code}
                        </button>
                      </td>
                      <td>
                        {row.code}
                        <br />
                        {row.data.planName || "Kế hoạch hội nhập"}
                      </td>
                      <td>
                        {row.data.position}
                        <br />
                        {row.data.department}
                      </td>
                      <td>{date(row.data.probationDueOn)}</td>
                      <td>{row.data.probationEvaluation ? "Đã gửi HR" : "Nháp"}</td>
                      <td>
                        {probationHrAssessmentCurrent(row.data)
                          ? "Đã đánh giá"
                          : row.data.probationHrAssessment
                            ? "Cần đánh giá lại"
                            : "Chưa đánh giá"}
                      </td>
                      <td>
                        <Badge
                          status={
                            onboardingEvaluationStages[
                              onboardingEvaluationStage(row.data)
                            ]
                          }
                        />
                      </td>
                      <td>
                        <div className="row-actions">
                          <button
                            className="btn"
                            aria-label={`Xem ${row.code}`}
                            onClick={() => select(row.id)}
                          >
                            <Eye size={16} /> Xem
                          </button>
                          {canEdit &&
                            !row.data.probationDecision &&
                            ((canEvaluate && !row.data.probationEvaluation) ||
                              (canHR && !!row.data.probationEvaluation)) && (
                              <button
                                className="btn"
                                aria-label={`Sửa ${row.code}`}
                                onClick={() => select(row.id, "edit")}
                              >
                                <Pencil size={16} /> Sửa
                              </button>
                            )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
      {selected && !loading && !error && (
        <Modal
          open
          wide
          title={`Đánh giá hội nhập · ${selected.data.name || selected.code}`}
          description={`${selected.code} · ${probationState(selected.data)}`}
          onClose={() => select(null)}
        >
          <div className="modal-body">
            <ProbationPanel
              key={selected.id}
              record={selected}
              canHR={canHR && params.get("mode") === "edit"}
              canEvaluate={
                canEvaluate &&
                params.get("mode") === "edit" &&
                !selected.data.probationEvaluation
              }
              onUpdated={(updated) =>
                setRows((current) =>
                  current.map((row) => (row.id === updated.id ? updated : row)),
                )
              }
            />
          </div>
          <div className="modal-footer">
            <button className="btn" onClick={() => select(null)}>
              Đóng đánh giá
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
