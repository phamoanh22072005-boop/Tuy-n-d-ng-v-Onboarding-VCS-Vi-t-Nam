import { FieldHelp } from "../../../components/ui/FieldHelp";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { api } from "../../../lib/api";
import { Badge } from "../../../components/ui/Badge";
import { date } from "../../../lib/format";
import {
  handoverKinds,
  handoverLabels,
  handoverStatusLabels,
  handoverDraftSchema,
  handoverProgress,
  documentChecklist,
  type HandoverDraftInput,
  type HandoverDraft,
  type HandoverItem,
  type HandoverKind,
  type RecordItem,
} from "../../../shared/domain";
function HandoverEditor({
  kind,
  item,
  busy,
  onSave,
}: {
  kind: HandoverKind;
  item?: HandoverItem;
  busy: boolean;
  onSave: (data: HandoverDraft) => void;
}) {
  const draftValues = (value?: HandoverItem): HandoverDraft => ({
    description: value?.description || "",
    reference: value?.reference || "",
    owner: value?.owner || "",
    recipient: value?.recipient || "",
    notes: value?.notes || "",
  });
  const form = useForm<HandoverDraftInput, unknown, HandoverDraft>({
    resolver: zodResolver(handoverDraftSchema),
    defaultValues: draftValues(item),
  });
  useEffect(() => {
    form.reset(draftValues(item));
  }, [item, form]);
  return (
    <form onSubmit={form.handleSubmit(onSave)} className="handover-form">
      <div className="form-grid">
        {(
          [
            ["description", "Nội dung bàn giao"],
            [
              "reference",
              kind === "equipment"
                ? "Mã tài sản / serial"
                : "Email / định danh tài khoản",
            ],
            ["owner", "Người phụ trách bàn giao"],
            ["recipient", "Người nhận bàn giao"],
            ["notes", "Ghi chú bàn giao"],
          ] as const
        ).map(([key, label]) => (
          <label key={key}>
            <span>
              {label}
              {key !== "notes" && <em> *</em>}
            </span>
            {["description", "notes"].includes(key) ? (
              <>
                <textarea rows={2} {...form.register(key)} disabled={busy} />
                <FieldHelp field={{ type: "textarea", key: key, label: label }} />
              </>
            ) : (
              <>
                <input {...form.register(key)} disabled={busy} />
                <FieldHelp field={{ type: "text", key: key, label: label }} />
              </>
            )}
            {form.formState.errors[key] && (
              <small className="field-error">{form.formState.errors[key]?.message}</small>
            )}
          </label>
        ))}
      </div>
      <button className="btn" disabled={busy} type="submit">
        Lưu nội dung {handoverLabels[kind]}
      </button>
    </form>
  );
}
export function HandoverPanel({
  record,
  canManage,
  onUpdated,
}: {
  record: RecordItem;
  canManage: boolean;
  onUpdated: (record: RecordItem) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState(false);
  const [receipts, setReceipts] = useState<Record<string, string>>({});
  const [consent, setConsent] = useState<Record<string, boolean>>({});
  const active = canManage && record.status === "Đang hội nhập";
  async function act(body: Record<string, unknown>) {
    try {
      setBusy(true);
      setError("");
      const updated = await api<RecordItem>(`/records/onboarding/${record.id}/handover`, {
        method: "POST",
        body: JSON.stringify({ ...body, version: record.version }),
      });
      onUpdated(updated);
      setConfirmation(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="handover-panel">
      <h3>Bàn giao tài khoản – thiết bị</h3>
      <div className="notice">
        Chỉ ghi thông tin bàn giao và định danh tài khoản.{" "}
        <b>Không nhập mật khẩu, mã OTP, khóa API hoặc thông tin đăng nhập bí mật.</b> Việc
        ghi nhận tại đây không tự cấp tài khoản hay thiết bị trong hệ thống khác.
      </div>
      {record.data.handoverWorkflowVersion !== 1 ? (
        <>
          <p>
            Kế hoạch cũ đang dùng checklist thủ công. Chuyển quy trình sẽ yêu cầu xác nhận
            nhận thiết bị lại, không tự coi checkbox cũ là chứng từ bàn giao.
          </p>
          {active && (
            <>
              <button
                className="btn"
                disabled={busy}
                onClick={() => setConfirmation(!confirmation)}
              >
                Chuyển sang quy trình bàn giao
              </button>
              {confirmation && (
                <div className="notice">
                  <p>
                    Giữ các hoạt động khác, đặt lại hoạt động Nhận thiết bị và tạo hai
                    nhóm bàn giao.
                  </p>
                  <button
                    className="btn primary"
                    disabled={busy}
                    onClick={() => act({ action: "enable" })}
                  >
                    Xác nhận chuyển quy trình
                  </button>
                </div>
              )}
            </>
          )}
        </>
      ) : (
        <>
          <p>
            Tiến độ bàn giao: <b>{handoverProgress(record.data)}%</b> · Hoàn tất khi cả
            thiết bị và tài khoản đã được ghi nhận nhận.
          </p>
          <p>
            Trước khi bàn giao, hồ sơ nhân viên cùng offer phải được HR xác nhận đủ{" "}
            {documentChecklist.length} nhóm tài liệu. Lập kế hoạch chuẩn bị trước vẫn được
            phép.
          </p>
          <div className="employee-document-list">
            {handoverKinds.map((kind) => {
              const item = record.data.handovers?.[kind] as HandoverItem | undefined;
              return (
                <article className="employee-document-card" key={kind}>
                  <div className="employee-document-heading">
                    <h4>{handoverLabels[kind]}</h4>
                    <Badge
                      status={
                        item ? handoverStatusLabels[item.status] : "Chưa lập bàn giao"
                      }
                    />
                  </div>
                  {active && (!item || item.status === "planned") ? (
                    <HandoverEditor
                      kind={kind}
                      item={item}
                      busy={busy}
                      onSave={(data) => act({ action: "plan", kind, data })}
                    />
                  ) : (
                    item && (
                      <div className="detail-grid">
                        <div>
                          <small>Nội dung</small>
                          <div>{item.description}</div>
                        </div>
                        <div>
                          <small>Mã / định danh</small>
                          <div className="document-filename">{item.reference}</div>
                        </div>
                        <div>
                          <small>Người phụ trách</small>
                          <div>{item.owner}</div>
                        </div>
                        <div>
                          <small>Người nhận</small>
                          <div>{item.recipient}</div>
                        </div>
                        {item.notes && (
                          <div className="detail-wide">
                            <small>Ghi chú</small>
                            <div>{item.notes}</div>
                          </div>
                        )}
                      </div>
                    )
                  )}
                  {item?.deliveredAt && (
                    <p>
                      Đã bàn giao: {date(item.deliveredAt, true)} · Người ghi nhận:{" "}
                      {item.deliveredBy}
                    </p>
                  )}
                  {item?.receivedAt && (
                    <>
                      <p>
                        Ghi nhận đã nhận: {date(item.receivedAt, true)} ·{" "}
                        {item.recordedBy}
                      </p>
                      <p>Căn cứ xác nhận: {item.receiptNote}</p>
                    </>
                  )}
                  {active && item?.status === "planned" && (
                    <button
                      className="btn primary"
                      disabled={busy}
                      onClick={() => act({ action: "deliver", kind })}
                    >
                      Ghi nhận đã bàn giao {handoverLabels[kind]}
                    </button>
                  )}
                  {active && item?.status === "delivered" && (
                    <div className="handover-receipt">
                      <label>
                        Căn cứ xác nhận nhận {handoverLabels[kind]}
                        <>
                          <textarea
                            rows={2}
                            maxLength={2000}
                            disabled={busy}
                            value={receipts[kind] || ""}
                            onChange={(e) =>
                              setReceipts((value) => ({
                                ...value,
                                [kind]: e.target.value,
                              }))
                            }
                          />
                          <FieldHelp
                            field={{ type: "textarea", label: "Căn cứ xác nhận nhận" }}
                          />
                        </>
                      </label>
                      <label className="checkbox-label">
                        <>
                          <input
                            type="checkbox"
                            disabled={busy}
                            checked={consent[kind] || false}
                            onChange={(e) =>
                              setConsent((value) => ({
                                ...value,
                                [kind]: e.target.checked,
                              }))
                            }
                          />
                        </>
                        Tôi đã đối chiếu người nhận và căn cứ xác nhận{" "}
                        {handoverLabels[kind]}.
                      </label>
                      <button
                        className="btn primary"
                        disabled={busy || !consent[kind] || !receipts[kind]?.trim()}
                        onClick={() =>
                          act({
                            action: "receive",
                            kind,
                            receiptNote: receipts[kind],
                            confirmed: true,
                          })
                        }
                      >
                        Xác nhận đã nhận {handoverLabels[kind]}
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
          <p className="muted">
            HR hoặc trưởng phòng có quyền ghi nhận theo biên bản/email xác nhận của nhân
            viên. Đây không phải chữ ký điện tử của nhân viên.
          </p>
        </>
      )}
      {error && (
        <div className="error-box" role="alert">
          {error}
        </div>
      )}
    </section>
  );
}
