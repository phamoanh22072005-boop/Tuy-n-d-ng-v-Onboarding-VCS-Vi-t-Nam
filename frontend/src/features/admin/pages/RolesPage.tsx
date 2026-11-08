import { useEffect, useState } from "react";
import { ShieldCheck, Plus, Save, RotateCcw, LockKeyhole } from "lucide-react";
import { api } from "../../../lib/api";
import { useAuth } from "../../auth/stores/auth.store";
import { useToast } from "../../../stores/toast.store";
import { modules } from "../../../shared/domain";
import { PageHead } from "../../../components/PageHead";
import { CustomSelect } from "../../../components/ui/CustomSelect";
import { Modal } from "../../../components/ui/Modal";
import { Loading } from "../../../components/ui/Loading";

type RoleForm = {
  code: string;
  name: string;
  description: string;
  active: boolean;
  permissions: Record<string, Record<string, boolean>>;
};
const actions = {
  view: "Xem",
  create: "Thêm",
  edit: "Sửa",
  delete: "Xóa",
  approve: "Phê duyệt",
};
const blank = { code: "", name: "", description: "" };
export function Roles() {
  const [rows, setRows] = useState<RoleForm[]>([]);
  const [code, setCode] = useState("HR");
  const [form, setForm] = useState<RoleForm | null>(null);
  const [creating, setCreating] = useState(false);
  const [newRole, setNewRole] = useState(blank);
  const [error, setError] = useState("");
  const [createError, setCreateError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const show = useToast((s) => s.show);
  useEffect(() => {
    api<RoleForm[]>("/roles")
      .then(setRows)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => {
    setForm(structuredClone(rows.find((role) => role.code === code) || null));
  }, [code, rows]);
  const original = rows.find((role) => role.code === code);
  const dirty = !!form && JSON.stringify(form) !== JSON.stringify(original);
  const locked = code === "ADMIN";
  function changeRole(next: string) {
    if (
      dirty &&
      !window.confirm("Bạn chưa lưu thay đổi. Chuyển vai trò và bỏ các thay đổi này?")
    )
      return;
    setCode(next);
    setError("");
  }
  function permission(module: string, action: string, checked: boolean) {
    setForm((current) => {
      if (!current) return current;
      const values = { ...current.permissions[module], [action]: checked };
      if (action === "view" && !checked)
        for (const key of Object.keys(actions)) values[key] = false;
      if (action !== "view" && checked) values.view = true;
      return { ...current, permissions: { ...current.permissions, [module]: values } };
    });
  }
  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!form || locked || busy) return;
    setBusy(true);
    setError("");
    try {
      const updated = {
        ...form,
        name: form.name.trim(),
        description: form.description.trim(),
      };
      await api(`/roles/${code}`, { method: "PUT", body: JSON.stringify(updated) });
      setRows((current) => current.map((role) => (role.code === code ? updated : role)));
      show("Đã lưu vai trò và phân quyền.");
      await useAuth.getState().load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <PageHead
        eyebrow="QUẢN TRỊ HỆ THỐNG"
        title="Vai trò & phân quyền"
        description="Chọn vai trò, cập nhật thông tin và cấp quyền cho từng chức năng."
      >
        <button
          className="btn primary"
          disabled={busy}
          onClick={() => {
            setNewRole(blank);
            setCreateError("");
            setCreating(true);
          }}
        >
          <Plus size={17} />
          Thêm vai trò
        </button>
      </PageHead>
      {error && (
        <div className="error-box" role="alert">
          {error}
        </div>
      )}
      {loading ? (
        <Loading />
      ) : (
        <form className="panel role-editor" onSubmit={save}>
          <div className="role-editor-heading">
            <div className="role-heading-icon">
              <ShieldCheck size={22} />
            </div>
            <div>
              <h2>Thiết lập vai trò</h2>
              <p>Quản lý thông tin và phạm vi truy cập của nhóm người dùng.</p>
            </div>
          </div>
          <div className="role-info-grid">
            <label>
              <span>Vai trò đang chỉnh sửa</span>
              <CustomSelect
                ariaLabel="Vai trò đang chỉnh sửa"
                disabled={busy}
                value={code}
                onChange={changeRole}
                options={rows.map((role) => ({
                  value: role.code,
                  label: role.name,
                  badge: role.active ? "Hoạt động" : "Tạm khóa",
                }))}
              />
            </label>
            {form && (
              <>
                <label>
                  <span>
                    Tên vai trò <em>*</em>
                  </span>
                  <input
                    aria-label="Tên vai trò"
                    required
                    maxLength={150}
                    value={form.name}
                    disabled={locked || busy}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </label>
                <label className="role-active">
                  <input
                    type="checkbox"
                    checked={form.active}
                    disabled={locked || busy}
                    onChange={(e) => setForm({ ...form, active: e.target.checked })}
                  />
                  <span>
                    <b>Cho phép sử dụng</b>
                    <small>
                      {form.active
                        ? "Người dùng thuộc vai trò này được đăng nhập."
                        : "Người dùng thuộc vai trò này bị tạm khóa đăng nhập."}
                    </small>
                  </span>
                </label>
                <label className="role-description-field">
                  <span>Mô tả vai trò</span>
                  <textarea
                    aria-label="Mô tả vai trò"
                    rows={2}
                    maxLength={3000}
                    value={form.description || ""}
                    disabled={locked || busy}
                    placeholder="Ví dụ: Phụ trách tiếp nhận hồ sơ và tổ chức phỏng vấn."
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                  />
                </label>
              </>
            )}
          </div>
          {form && (
            <>
              {locked && (
                <div className="role-lock-notice">
                  <LockKeyhole size={18} />
                  Admin là vai trò hệ thống có toàn quyền và không thể chỉnh sửa.
                </div>
              )}
              <div className="role-permissions-heading">
                <div>
                  <h2>Quyền theo chức năng</h2>
                  <p>
                    Chọn quyền thao tác sẽ bật quyền Xem. Bỏ quyền Xem sẽ bỏ toàn bộ quyền
                    của chức năng đó.
                  </p>
                </div>
                <span className="role-count">
                  {modules.filter((m) => locked || form.permissions[m.key]?.view).length}/
                  {modules.length} chức năng
                </span>
              </div>
              <div className="table-scroll role-permissions-table">
                <table>
                  <thead>
                    <tr>
                      <th>Chức năng</th>
                      {Object.entries(actions).map(([action, label]) => (
                        <th key={action} className="center">
                          {label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {modules.map((module) => (
                      <tr key={module.key}>
                        <td>
                          <b>{module.label}</b>
                        </td>
                        {Object.entries(actions).map(([action, label]) => (
                          <td key={action} className="center">
                            <input
                              type="checkbox"
                              aria-label={`${module.label} ${label}`}
                              checked={locked || !!form.permissions[module.key]?.[action]}
                              disabled={locked || busy}
                              onChange={(e) =>
                                permission(module.key, action, e.target.checked)
                              }
                            />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="role-scope-note">
                Quyền được cấp vẫn tuân theo phạm vi phòng ban, trạng thái hồ sơ và thẩm
                quyền phê duyệt.
              </p>
              <div className="role-save-bar">
                <span className={dirty ? "role-unsaved" : "muted"}>
                  {locked
                    ? "Vai trò được bảo vệ"
                    : dirty
                      ? "Có thay đổi chưa được lưu"
                      : "Không có thay đổi chưa lưu"}
                </span>
                <div>
                  <button
                    className="btn"
                    type="button"
                    disabled={!dirty || busy || locked}
                    onClick={() => {
                      setForm(structuredClone(original!));
                      setError("");
                    }}
                  >
                    <RotateCcw size={16} />
                    Hoàn tác
                  </button>
                  <button
                    className="btn primary"
                    type="submit"
                    disabled={!dirty || busy || locked}
                  >
                    <Save size={16} />
                    {busy ? "Đang lưu…" : "Lưu thay đổi"}
                  </button>
                </div>
              </div>
            </>
          )}
        </form>
      )}
      {creating && (
        <Modal
          open
          onClose={() => {
            if (!busy) setCreating(false);
          }}
          title="Thêm vai trò mới"
          description="Tạo nhóm người dùng mới. Bạn sẽ cấp quyền sau khi tạo."
        >
          <form
            onSubmit={async (event) => {
              event.preventDefault();
              if (busy) return;
              if (
                dirty &&
                !window.confirm(
                  "Tạo vai trò mới sẽ chuyển sang vai trò đó. Bỏ các thay đổi chưa lưu?",
                )
              )
                return;
              setBusy(true);
              setCreateError("");
              try {
                const payload = {
                  code: newRole.code.trim(),
                  name: newRole.name.trim(),
                  description: newRole.description.trim(),
                };
                await api("/roles", { method: "POST", body: JSON.stringify(payload) });
                const fresh = await api<RoleForm[]>("/roles");
                setRows(fresh);
                setCode(payload.code);
                setCreating(false);
                show("Đã tạo vai trò. Hãy cấp quyền và lưu thay đổi.");
              } catch (e) {
                setCreateError((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <div className="modal-body role-create-fields">
              <label>
                <span>
                  Mã vai trò <em>*</em>
                </span>
                <input
                  aria-label="Mã vai trò"
                  required
                  pattern="[A-Z][A-Z0-9_]{1,39}"
                  maxLength={40}
                  disabled={busy}
                  value={newRole.code}
                  placeholder="Ví dụ: HR_SUPPORT"
                  onChange={(e) =>
                    setNewRole({ ...newRole, code: e.target.value.toUpperCase() })
                  }
                />
                <small className="field-help">
                  Dùng 2–40 ký tự: chữ IN HOA, số hoặc dấu gạch dưới; bắt đầu bằng chữ
                  cái. Mã không đổi sau khi tạo.
                </small>
              </label>
              <label>
                <span>
                  Tên vai trò <em>*</em>
                </span>
                <input
                  aria-label="Tên vai trò mới"
                  required
                  maxLength={150}
                  disabled={busy}
                  value={newRole.name}
                  placeholder="Ví dụ: Nhân sự hỗ trợ"
                  onChange={(e) => setNewRole({ ...newRole, name: e.target.value })}
                />
              </label>
              <label>
                <span>Mô tả</span>
                <textarea
                  aria-label="Mô tả vai trò mới"
                  rows={3}
                  maxLength={3000}
                  disabled={busy}
                  value={newRole.description}
                  placeholder="Vai trò này phụ trách công việc gì?"
                  onChange={(e) =>
                    setNewRole({ ...newRole, description: e.target.value })
                  }
                />
              </label>
              {createError && (
                <div className="error-box" role="alert">
                  {createError}
                </div>
              )}
            </div>
            <div className="modal-footer">
              <button
                className="btn"
                type="button"
                disabled={busy}
                onClick={() => setCreating(false)}
              >
                Hủy
              </button>
              <button className="btn primary" disabled={busy}>
                <Plus size={16} />
                {busy ? "Đang tạo…" : "Tạo vai trò"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
