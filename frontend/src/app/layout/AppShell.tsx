import { hasAccess } from "../../lib/access";
import {
  Bell,
  Building2,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  HelpCircle,
  LogOut,
  Menu,
  Search,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { moduleMap, roleLabels } from "../../shared/domain";
import { Brand } from "../../components/Brand";
import { Avatar } from "../../components/ui/Avatar";
import { Modal } from "../../components/ui/Modal";
import { useAuth } from "../../features/auth/stores/auth.store";
import { useData } from "../../features/dashboard/stores/dashboard.store";
import { api } from "../../lib/api";
import { date } from "../../lib/format";
import { useToast } from "../../stores/toast.store";
import { useUI } from "../../stores/ui.store";
import { icons, navGroups, navigationLabels } from "../config/navigation";
import { InternalRoutes } from "../InternalRoutes";

export function Shell() {
  const { user, permissions, logout } = useAuth();
  const { sidebar, setSidebar } = useUI();
  const data = useData();
  const pathname = useLocation().pathname;
  const module = pathname.split("/")[1] || "dashboard";
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [notes, setNotes] = useState<any[]>([]);
  const navigate = useNavigate();
  const [globalSearch, setGlobalSearch] = useState("");
  const [help, setHelp] = useState(false);
  const show = useToast((s) => s.show);
  useEffect(() => {
    const mobile = window.matchMedia("(max-width: 760px)");
    const closeMobileSidebar = () => {
      if (mobile.matches) setSidebar(false);
    };
    closeMobileSidebar();
    mobile.addEventListener("change", closeMobileSidebar);
    return () => mobile.removeEventListener("change", closeMobileSidebar);
  }, [setSidebar]);
  useEffect(() => {
    data.load();
  }, [pathname]);
  useEffect(() => {
    let active = true;
    const refresh = () =>
      api("/notifications")
        .then((rows) => {
          if (active) setNotes(rows);
        })
        .catch(() => {});
    refresh();
    const timer = window.setInterval(refresh, 15000);
    window.addEventListener("focus", refresh);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [pathname]);
  const unread = notes.filter((n) => !n.is_read).length;
  const label = navigationLabels[module] || moduleMap[module]?.label || "Không tìm thấy";
  return (
    <div className={`app ${sidebar ? "" : "collapsed"}`}>
      <aside className="sidebar">
        <Link to="/" className="brand-link">
          <Brand />
        </Link>
        <div className="workspace">
          <div className="workspace-icon">
            <Building2 size={19} />
          </div>
          <div>
            <b>VCS Việt Nam</b>
            <small>Không gian làm việc</small>
          </div>
          <ChevronDown size={15} />
        </div>
        <nav>
          {navGroups
            .map((group) => ({
              ...group,
              items: group.items.filter((key) => hasAccess({ user, permissions }, key)),
            }))
            .filter((group) => group.items.length > 0)
            .map((group) => (
              <div className="nav-group" key={group.title}>
                <p>{group.title}</p>
                {group.items.map((key) => {
                  const Icon = icons[key];
                  const count =
                    key === "proposals"
                      ? data.records.filter(
                          (r) => r.module === key && r.status === "Chờ phê duyệt",
                        ).length
                      : 0;
                  return (
                    <NavLink
                      key={key}
                      to={key === "dashboard" ? "/" : `/${key}`}
                      end={key === "dashboard"}
                      className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
                    >
                      <Icon size={19} />
                      <span>{navigationLabels[key] || moduleMap[key]?.label || key}</span>
                      {count > 0 && <em>{count}</em>}
                    </NavLink>
                  );
                })}
              </div>
            ))}
        </nav>
        <div className="sidebar-bottom">
          <Link to="/careers" target="_blank">
            <ExternalLink size={16} />
            Trang tuyển dụng
            <ExternalLink size={12} />
          </Link>
          <button onClick={() => setHelp(true)}>
            <HelpCircle size={16} />
            Trung tâm trợ giúp
          </button>
          <div className="user-card">
            <Avatar name={user!.name} />
            <div>
              <b>{user!.name}</b>
              <small>{roleLabels[user!.role]}</small>
            </div>
            <button
              className="icon-btn"
              aria-label="Đăng xuất"
              onClick={() => logout().catch((e) => show(e.message, "error"))}
            >
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>
      <div className="main-wrap">
        <header className="topbar">
          <div className="breadcrumb">
            <button
              className="icon-btn"
              onClick={() => setSidebar(!sidebar)}
              aria-label="Đóng/mở thanh điều hướng"
            >
              <Menu size={20} />
            </button>
            <span>Không gian làm việc</span>
            <ChevronRight size={14} />
            <b>{label}</b>
          </div>
          <div className="top-actions">
            <form
              className="global-search"
              onSubmit={(e) => {
                e.preventDefault();
                navigate(`/candidates?q=${encodeURIComponent(globalSearch)}`);
              }}
            >
              <Search size={16} />
              <>
                <input
                  aria-label="Tìm nhanh ứng viên"
                  placeholder="Tìm kiếm ứng viên…"
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                />
              </>
              <kbd>↵</kbd>
            </form>
            <div className="notification-wrap">
              <button
                className="icon-btn notification-btn"
                aria-label="Thông báo"
                onClick={() => {
                  setNotificationOpen(!notificationOpen);
                  if (!notificationOpen) {
                    api("/notifications/read", { method: "POST" })
                      .then(() =>
                        setNotes((n) => n.map((x) => ({ ...x, is_read: true }))),
                      )
                      .catch((e) => show(e.message, "error"));
                  }
                }}
              >
                <Bell size={20} />
                {unread > 0 && <span />}
              </button>
              {notificationOpen && (
                <div className="notification-dropdown">
                  <b>Hồ sơ ứng tuyển mới</b>
                  {notes.length ? (
                    notes.map((n) => (
                      <button
                        key={n.id}
                        onClick={() => {
                          navigate(`/${n.module}?q=${encodeURIComponent(n.record_code || "")}`);
                          setNotificationOpen(false);
                        }}
                      >
                        <Bell size={15} />
                        <span>
                          <strong>{n.title}</strong>
                          <small>{n.record_code} · {n.name}</small>
                          {n.position && <small>Vị trí: {n.position}</small>}
                          {n.department && <small>Phòng ban: {n.department}</small>}
                          {n.source && <small>Nguồn: {n.source}</small>}
                          <small>{date(n.created_at, true)}</small>
                        </span>
                      </button>
                    ))
                  ) : (
                    <p>Chưa có hồ sơ ứng tuyển mới.</p>
                  )}
                </div>
              )}
            </div>
            <span className="top-divider" />
            <Avatar name={user!.name} size="small" />
          </div>
        </header>
        <main>
          <InternalRoutes />
        </main>
        <footer className="app-footer">
          <span>© 2026 VCS Việt Nam</span>
          <span>
            VCS Talent <span className="footer-dot">·</span> Recruitment & Onboarding
          </span>
        </footer>
      </div>
      <Modal open={help} onClose={() => setHelp(false)} title="Trợ giúp sử dụng">
        <div className="modal-body">
          <h3>Quy trình tuyển dụng</h3>
          <p>
            Trưởng phòng tạo đề xuất → HR phê duyệt → HR tạo kế hoạch → Giám đốc phê duyệt
            → Sàng lọc ứng viên → Phỏng vấn và đánh giá → Phê duyệt Offer → Hội nhập.
          </p>
          <p>
            Chỉ chỉnh sửa đề xuất, kế hoạch và offer ở trạng thái Bản nháp hoặc Yêu cầu
            chỉnh sửa. Có thể thu hồi hồ sơ đang chờ phê duyệt.
          </p>
          <div className="notice">
            Dữ liệu demo chỉ dùng để trải nghiệm. Email cần cấu hình SMTP; đánh giá AI
            chưa được kết nối.
          </div>
        </div>
      </Modal>
    </div>
  );
}
