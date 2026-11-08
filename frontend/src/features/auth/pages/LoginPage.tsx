import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { Users, UserCheck, ExternalLink, ShieldCheck, LoaderCircle } from "lucide-react";
import { useAuth } from "../stores/auth.store";
import { Brand } from "../../../components/Brand";

export function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<{ username: string; password: string }>({
    defaultValues: { username: "hr", password: "" },
  });
  const [error, setError] = useState("");
  if (user) return <Navigate to="/" replace />;
  return (
    <div className="login-page">
      <div className="login-story">
        <Brand />
        <div>
          <span className="eyebrow">VCS VIỆT NAM</span>
          <h1>
            Đúng người.
            <br />
            Đúng cơ hội.
          </h1>
          <p>
            Kết nối nhân tài với những cơ hội mới.
            <br />
            Đồng hành từ ứng tuyển đến hội nhập.
          </p>
          <div className="login-process">
            <Users />
            <span>Tuyển dụng</span>
            <span className="line" />
            <UserCheck />
            <span>Hội nhập</span>
          </div>
        </div>
        <small>Hệ thống quản lý tuyển dụng & hội nhập nhân sự</small>
      </div>
      <div className="login-form">
        <div className="login-box">
          <div className="login-icon">
            <ShieldCheck size={26} />
          </div>
          <h2>Chào mừng trở lại</h2>
          <p>Đăng nhập để tiếp tục làm việc với VCS Talent.</p>
          <form
            onSubmit={handleSubmit(async (d) => {
              try {
                setError("");
                await login(d.username, d.password);
                navigate("/");
              } catch (e) {
                setError((e as Error).message);
              }
            })}
          >
            <label>
              Tên đăng nhập
              <>
                <input
                  autoComplete="username"
                  {...register("username", {
                    required: "Vui lòng nhập tên đăng nhập",
                  })}
                />
              </>
              {errors.username && (
                <small className="field-error">{errors.username.message}</small>
              )}
            </label>
            <label>
              Mật khẩu
              <>
                <input
                  type="password"
                  autoComplete="current-password"
                  {...register("password", {
                    required: "Vui lòng nhập mật khẩu",
                  })}
                />
              </>
              {errors.password && (
                <small className="field-error">{errors.password.message}</small>
              )}
            </label>
            {error && <div className="error-box">{error}</div>}
            <button className="btn primary full" disabled={isSubmitting}>
              {isSubmitting ? <LoaderCircle className="spin" size={17} /> : null}
              Đăng nhập
            </button>
          </form>
          {import.meta.env.DEV && (
            <div className="demo-accounts">
              <span>TÀI KHOẢN DEMO</span>
              <p>
                <code>hr</code> · <code>manager</code> · <code>director</code> ·{" "}
                <code>interviewer</code> · <code>admin</code>
              </p>
              <p>
                Mật khẩu: <code>Vcs@2026Demo!</code>
              </p>
            </div>
          )}
          <Link to="/careers" className="text-link">
            Khám phá cơ hội nghề nghiệp <ExternalLink size={14} />
          </Link>
        </div>
        <small className="login-copyright">© 2026 VCS Việt Nam</small>
      </div>
    </div>
  );
}
