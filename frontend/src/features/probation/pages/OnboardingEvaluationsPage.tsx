import { useEffect, useId, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { RefreshCw, Eye, Pencil, Plus, Trash2, CheckCircle2, Send } from "lucide-react";
import { api } from "../../../lib/api";
import { date } from "../../../lib/format";
import { hasAccess } from "../../../lib/access";
import { PageHead } from "../../../components/PageHead";
import { Loading } from "../../../components/ui/Loading";
import { Empty } from "../../../components/ui/Empty";
import { Modal } from "../../../components/ui/Modal";
import { Badge } from "../../../components/ui/Badge";
import { CustomSelect } from "../../../components/ui/CustomSelect";
import { useAuth } from "../../auth/stores/auth.store";
import { useToast } from "../../../stores/toast.store";
import { normalizeSearch } from "../../records/lib/search";
import {
  type RecordItem,
} from "../../../shared/domain";
import { ProbationPanel } from "../components/ProbationPanel";
import { HrAssessmentForm } from "../components/HrAssessmentForm";
import { OnboardingEvaluationMetrics } from "../components/OnboardingEvaluationMetrics";
import { DepartmentEvaluationSheet } from "../components/DepartmentEvaluationSheet";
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
  const [deletion, setDeletion] = useState<RecordItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [conclusion, setConclusion] = useState<RecordItem | null>(null);
  const [concluding, setConcluding] = useState(false);
  const [conclusionError, setConclusionError] = useState("");
  const [evaluationPickerOpen, setEvaluationPickerOpen] = useState(false);
  const [evaluationId, setEvaluationId] = useState("");
  const [evaluableRows, setEvaluableRows] = useState<RecordItem[]>([]);
  const [pickerLoading, setPickerLoading] = useState(false);
  const [pickerError, setPickerError] = useState("");
  const [creatingBusy, setCreatingBusy] = useState(false);
  const createFormId = useId();
  const conclusionFormId = useId();
  const show = useToast(s => s.show);
  const [params, setParams] = useSearchParams();
  const hideDrafts = user?.role === "HR";
  const visibleRows = hideDrafts ? rows.filter(row => onboardingEvaluationStage(row.data) !== "draft") : rows;
  const selected = visibleRows.find((row) => row.id === params.get("id"));
  const evaluationToCreate = evaluableRows.find(row => row.id === evaluationId);
  const canEdit = hasAccess({ user, permissions }, "onboarding", "edit");
  const canHR = canEdit && ["HR", "ADMIN"].includes(user!.role);
  const canEvaluate = canEdit && ["DEPT_MANAGER", "ADMIN"].includes(user!.role);
  const canStartEvaluation = canEvaluate;
  useEffect(() => {
    if (!evaluationPickerOpen || !canStartEvaluation) return;
    const controller = new AbortController();
    setPickerLoading(true);
    setPickerError("");
    api<RecordItem[]>("/records/onboarding?view=evaluation-options", { signal: controller.signal })
      .then(options => {
        if (controller.signal.aborted) return;
        setEvaluableRows(options);
        setEvaluationId("");
        setRows(current => {
          const byId = new Map(current.map(row => [row.id, row]));
          options.forEach(option => byId.set(option.id, option));
          return [...byId.values()];
        });
      })
      .catch(error => {
        if (!controller.signal.aborted) {
          setEvaluableRows([]);
          setPickerError(error.message);
        }
      })
      .finally(() => { if (!controller.signal.aborted) setPickerLoading(false); });
    return () => controller.abort();
  }, [evaluationPickerOpen, canStartEvaluation]);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    api<RecordItem[]>("/records/onboarding?view=evaluations", { signal: controller.signal })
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
  const filtered = visibleRows.filter((row) => {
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
  const openConclusion = (row: RecordItem) => {
    select(null);
    setConclusionError("");
    setConclusion(row);
  };
  const saveConclusion = async (data: any) => {
    if (!conclusion) return false;
    try {
      setConcluding(true);
      setConclusionError("");
      const updated = await api<RecordItem>(`/records/onboarding/${conclusion.id}/probation/hr-save`, {
        method: "POST", body: JSON.stringify({ version: conclusion.version, data }),
      });
      setRows(current => current.map(row => row.id === updated.id ? updated : row));
      setConclusion(null);
      show("Đã lưu kết luận HR. Trạng thái đã chuyển sang Đã kết luận.");
      return true;
    } catch (e) {
      setConclusionError((e as Error).message);
      return false;
    } finally { setConcluding(false); }
  };
  const employeeSelector = (disabled: boolean) => (
      <CustomSelect
        ariaLabel="Chọn nhân viên đánh giá hội nhập"
        placeholder="Chọn nhân viên"
        value={evaluationId}
        onChange={setEvaluationId}
        disabled={disabled || !evaluableRows.length}
        options={evaluableRows.map(row => ({
          value: row.id,
          label: `${row.code} · ${row.data.name || row.code}`,
          desc: [row.data.position, row.data.department].filter(Boolean).join(" · "),
        }))}
      />
  );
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
        {canStartEvaluation && (
          <button
            type="button"
            className="btn primary"
            disabled={loading || !!error}
            onClick={() => {
              setEvaluationId("");
              setEvaluableRows([]);
              setPickerLoading(true);
              setEvaluationPickerOpen(true);
            }}
          >
            <Plus size={16} /> Thêm phiếu đánh giá
          </button>
        )}
      </PageHead>
      {!loading && !error && (
        <OnboardingEvaluationMetrics records={visibleRows} activeStatus={stage} onStatusSelect={setStage} hideDrafts={hideDrafts} />
      )}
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
            Trạng thái
            <select
              aria-label="Lọc trạng thái đánh giá hội nhập"
              value={stage}
              onChange={(e) => setStage(e.target.value)}
            >
              <option value="all">Tất cả</option>
              {Object.entries(onboardingEvaluationStages).filter(([value]) => !hideDrafts || value !== "draft").map(([value, label]) => (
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
              visibleRows.length
                ? "Không có nhân viên phù hợp bộ lọc"
                : "Chưa có kế hoạch hội nhập để đánh giá"
            }
            hint={
              visibleRows.length
                ? "Thử đổi từ khóa hoặc bước đánh giá."
                : "Chỉ hiển thị kế hoạch có offer đã được ứng viên đồng ý nhận việc và thuộc phạm vi được phân quyền."
            }
          />
        ) : (
          <>
            <p className="onboarding-evaluation-count">
              {filtered.length} / {visibleRows.length} kế hoạch hội nhập
            </p>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Nhân viên</th>
                    <th>Kế hoạch hội nhập</th>
                    <th>Vị trí / Phòng ban</th>
                    <th>Hạn thử việc</th>
                    <th>Trạng thái</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((row) => (
                    <tr key={row.id}>
                      <td>
                        <button className="row-name" onClick={() => select(row.id,
                          canEvaluate && row.status === "Đang hội nhập" && !row.data.probationDecision && !row.data.probationEvaluation ? "edit" : "view") }>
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
                             className="icon-btn"
                             title="Xem"
                            aria-label={`Xem ${row.code}`}
                            onClick={() => select(row.id)}
                          >
                             <Eye size={16} />
                          </button>
                          {canEdit &&
                            !row.data.probationDecision &&
                            (canEvaluate && !row.data.probationEvaluation) && (
                              <button
                                 className="icon-btn"
                                 title="Sửa"
                                aria-label={`Sửa ${row.code}`}
                                onClick={() => select(row.id, "edit")}
                              >
                                 <Pencil size={16} />
                              </button>
                             )}
                          {canHR && (
                            <button type="button" className="icon-btn" title={onboardingEvaluationStage(row.data) === "draft" ? "Chờ Trưởng phòng gửi phiếu đánh giá" : "Kết luận"} disabled={onboardingEvaluationStage(row.data) === "draft"} aria-label={`Kết luận ${row.code}`} onClick={() => openConclusion(row)}>
                              <CheckCircle2 size={16} />
                            </button>
                          )}
                          {canHR && row.status === "Đang hội nhập" && !row.data.probationDecision &&
                            (row.data.probationEvaluationDraft || row.data.probationEvaluation || row.data.probationHrAssessment || row.data.probationHrAssessmentDraft) && (
                            <button type="button" className="icon-btn danger" title="Xóa" aria-label={`Xóa đánh giá ${row.code}`} onClick={() => { setDeletion(row); setDeleteError(""); }}>
                              <Trash2 size={16} />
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
      {canStartEvaluation && (
        <Modal
          open={evaluationPickerOpen}
          wide
          hideHeader
          onClose={() => { if (!creatingBusy) setEvaluationPickerOpen(false); }}
          title="Thêm phiếu đánh giá"
          description="Chọn nhân viên và nhập đánh giá trong biểu mẫu bên dưới."
        >
          <div className="modal-body">
            {pickerLoading ? <Loading /> : pickerError ? <div className="error-box" role="alert">{pickerError}</div> : evaluationToCreate ? (
              <ProbationPanel
                key={evaluationToCreate.id}
                documentLayout
                showHrAssessment={false}
                record={evaluationToCreate}
                canHR={false}
                canEvaluate={canEvaluate}
                employeeSelector={employeeSelector}
                formElementId={createFormId}
                hideActions
                onBusyChange={setCreatingBusy}
                onUpdated={updated => {
                  setRows(current => current.map(row => row.id === updated.id ? updated : row));
                  setEvaluationPickerOpen(false);
                  show(updated.data.probationEvaluation ? "Đã lưu và gửi phiếu đánh giá cho HR thành công." : "Đã lưu nháp phiếu đánh giá thành công.");
                }}
              />
            ) : (
              evaluableRows.length ? (
                <DepartmentEvaluationSheet
                  record={{ id: "", code: "", module: "onboarding", data: {}, status: "", createdBy: null, createdAt: "", updatedAt: "", version: 0 }}
                  busy={false}
                  employeeSelector={employeeSelector}
                  formElementId={createFormId}
                  hideActions
                  onSave={async () => false}
                />
              ) : <p>Không có nhân viên đủ điều kiện lập phiếu. Nhân viên cần có offer đã được đồng ý nhận việc, đang hội nhập, thuộc phạm vi của bạn và chưa có phiếu đánh giá Trưởng phòng.</p>
            )}
          </div>
          <div className="modal-footer">
            <button className="btn" disabled={creatingBusy} onClick={() => setEvaluationPickerOpen(false)}>Hủy</button>
            <button type="submit" className="btn" form={createFormId} name="intent" value="draft" formNoValidate
              disabled={!evaluationToCreate || pickerLoading || !!pickerError || creatingBusy}>
              Lưu
            </button>
            <button type="submit" className="btn primary" form={createFormId}
              disabled={!evaluationToCreate || pickerLoading || !!pickerError || creatingBusy || evaluationToCreate.data.probationWorkflowVersion !== 1}>
              <Send size={16} /> Lưu và gửi HR
            </button>
          </div>
        </Modal>
      )}
      <Modal open={!!deletion} onClose={() => { if (!deleting) setDeletion(null); }} title="Xóa đánh giá hội nhập?">
        <div className="modal-body">
          <p>Xóa đánh giá Trưởng phòng và nhận xét HR của <b>{deletion?.data.name || deletion?.code}</b>? Kế hoạch hội nhập và báo cáo nhân viên vẫn được giữ lại để đánh giá lại.</p>
          {deleteError && <div className="error-box" role="alert">{deleteError}</div>}
        </div>
        <div className="modal-footer">
          <button className="btn" disabled={deleting} onClick={() => setDeletion(null)}>Hủy</button>
          <button className="btn danger" disabled={deleting} onClick={async () => {
            if (!deletion) return;
            try {
              setDeleting(true);
              const updated = await api<RecordItem>(`/records/onboarding/${deletion.id}/probation/evaluation`, { method: "DELETE", body: JSON.stringify({ version: deletion.version }) });
              setRows(current => current.map(row => row.id === updated.id ? updated : row));
              setDeletion(null);
              show("Đã xóa đánh giá hội nhập.");
            } catch (e) { setDeleteError((e as Error).message); }
            finally { setDeleting(false); }
          }}>{deleting ? "Đang xóa…" : "Xóa đánh giá"}</button>
        </div>
      </Modal>
      {conclusion && (
        <Modal open wide title={`Kết luận · ${conclusion.data.name || conclusion.code}`} description={`${conclusion.code} · Đánh giá của bộ phận Nhân sự`} onClose={() => { if (!concluding) setConclusion(null); }}>
          <div className="modal-body">
            {conclusionError && <div className="error-box" role="alert">{conclusionError}</div>}
            <HrAssessmentForm
              record={conclusion}
              formElementId={conclusionFormId}
              hideActions
              busy={concluding}
              readOnly={!!conclusion.data.probationDecision || conclusion.status !== "Đang hội nhập" || !conclusion.data.probationEvaluation}
              onSave={data => saveConclusion(data)}
            />
          </div>
          <div className="modal-footer">
            <button className="btn" disabled={concluding} onClick={() => setConclusion(null)}>Đóng</button>
            {!conclusion.data.probationDecision && conclusion.status === "Đang hội nhập" && conclusion.data.probationEvaluation && <>
              <button type="submit" form={conclusionFormId} className="btn primary" disabled={concluding}>{concluding ? "Đang lưu…" : "Lưu đánh giá HR"}</button>
            </>}
          </div>
        </Modal>
      )}
      {selected && !loading && !error && (
        <Modal
          open
          wide
          title={`Đánh giá Trưởng phòng · ${selected.data.name || selected.code}`}
          description={`${selected.code} · ${onboardingEvaluationStages[onboardingEvaluationStage(selected.data)]}`}
          onClose={() => select(null)}
        >
          <div className="modal-body">
            {params.get("mode") === "view" && selected.status === "Đang hội nhập" &&
              !selected.data.probationDecision &&
              (canEvaluate && !selected.data.probationEvaluation) && (
                <div className="notice onboarding-evaluation-edit-notice" role="status">
                  <span>Bạn đang ở chế độ xem. Chọn “Nhập đánh giá” để chỉnh sửa phiếu.</span>
                  <button type="button" className="btn primary" onClick={() => select(selected.id, "edit")}>
                    <Pencil size={16} /> Nhập đánh giá
                  </button>
                </div>
              )}
            {!selected.data.probationEvaluation && (
              selected.status !== "Đang hội nhập" || selected.data.probationDecision
                ? <p className="notice" role="status">Kế hoạch đã kết thúc hoặc đã có quyết định thử việc. Phiếu chỉ được xem.</p>
                : !canEvaluate && <p className="notice" role="status">
                    {user?.role === "HR"
                      ? "Đánh giá Trưởng phòng do Trưởng phòng hoặc Quản trị viên nhập. Tài khoản HR nhập nhận xét bằng nút Kết luận sau khi Trưởng phòng gửi phiếu."
                      : "Tài khoản hiện tại không có quyền nhập đánh giá Trưởng phòng. Phiếu chỉ được xem."}
                  </p>
            )}
            <ProbationPanel
              key={selected.id}
              onCancel={() => select(null)}
              documentLayout
              showHrAssessment={false}
              record={selected}
              canHR={canHR && params.get("mode") !== "view"}
              canEvaluate={
                canEvaluate &&
                params.get("mode") !== "view" &&
                !selected.data.probationEvaluation
              }
              onUpdated={(updated) => {
                setRows((current) =>
                  current.map((row) => (row.id === updated.id ? updated : row)),
                );
                show(updated.data.probationEvaluation ? "Đã lưu và gửi phiếu đánh giá cho HR thành công." : "Đã lưu nháp phiếu đánh giá thành công.");
              }}
            />
          </div>
          {canHR && params.get("mode") === "view" && (
            <div className="modal-footer">
              <button type="button" className="btn primary" disabled={onboardingEvaluationStage(selected.data) === "draft"} onClick={() => openConclusion(selected)}>
                <CheckCircle2 size={16} /> Kết luận
              </button>
            </div>
          )}
        </Modal>
      )}
    </>
  );
}
