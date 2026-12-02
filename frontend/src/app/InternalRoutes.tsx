import { hasAccess } from "../lib/access";
import { Routes, Route, Navigate } from "react-router-dom";
import { modules } from "../shared/domain";
import { Dashboard } from "../features/dashboard/pages/DashboardPage";
import { Reports } from "../features/reports/pages/ReportsPage";
import { Forbidden, Empty } from "../components/ui/Empty";
import { Roles } from "../features/admin/pages/RolesPage";
import { ModulePage } from "../features/records/pages/ModulePage";
import { CandidatesPage } from "../features/candidates/pages/CandidatesPage";
import { useAuth } from "../features/auth/stores/auth.store";
import { OnboardingEvaluationsPage } from "../features/probation/pages/OnboardingEvaluationsPage";
export function InternalRoutes() {
  const { user, permissions } = useAuth();
  return (
    <Routes>
      <Route index element={<Dashboard />} />
      <Route path="onboarding" element={<Navigate to="/onboardingEvaluations" replace />} />
      <Route
        path="onboardingEvaluations"
        element={
          hasAccess({ user, permissions }, "onboardingEvaluations") ? (
            <OnboardingEvaluationsPage />
          ) : (
            <Forbidden />
          )
        }
      />
      <Route
        path="reports"
        element={
          hasAccess({ user, permissions }, "reports") ? <Reports /> : <Forbidden />
        }
      />
      <Route
        path="roles"
        element={hasAccess({ user, permissions }, "roles") ? <Roles /> : <Forbidden />}
      />
      <Route
        path="candidates"
        element={
          hasAccess({ user, permissions }, "candidates") ? (
            <CandidatesPage />
          ) : (
            <Forbidden />
          )
        }
      />
      {modules
        .filter((m) => m.key !== "candidates" && m.key !== "onboarding")
        .map((m) => (
          <Route
            key={m.key}
            path={m.key}
            element={
              hasAccess({ user, permissions }, m.key) ? (
                <ModulePage key={m.key} config={m} />
              ) : (
                <Forbidden />
              )
            }
          />
        ))}
      <Route
        path="*"
        element={
          <Empty
            message="Không tìm thấy trang"
            hint="Chọn một chức năng trên thanh điều hướng."
          />
        }
      />
    </Routes>
  );
}
