import { CandidatePortalPage } from "../features/candidate-portal/CandidatePortalPage";
import { EmployeeQuestionnairePage } from "../features/employee-documents/pages/EmployeeQuestionnairePage";
import { ProbationReportPage } from "../features/probation/pages/ProbationReportPage";
import { EmployeeDocumentsPage } from "../features/employee-documents/pages/EmployeeDocumentsPage";
import { OfferResponsePage } from "../features/offers/pages/OfferResponsePage";
import { InterviewResponsePage } from "../features/interviews/pages/InterviewResponsePage";
import { useEffect, lazy, Suspense } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { useAuth } from "../features/auth/stores/auth.store";
const Careers = lazy(() =>
  import("../features/careers/pages/CareersPage").then((module) => ({
    default: module.Careers,
  })),
);
import { Login } from "../features/auth/pages/LoginPage";
import { Toasts } from "../components/ui/Toasts";
import { Loading } from "../components/ui/Loading";
import { Shell } from "./layout/AppShell";

export default function App() {
  const load = useAuth((s) => s.load);
  useEffect(() => {
    load();
  }, [load]);
  return (
    <>
      <Suspense fallback={<Loading />}>
        <Routes>
          <Route path="/candidate-portal" element={<CandidatePortalPage />} />
          <Route path="/employee-questionnaire" element={<EmployeeQuestionnairePage />} />
          <Route path="/careers" element={<Careers />} />
          <Route path="/interview-response" element={<InterviewResponsePage />} />
          <Route path="/employee-documents" element={<EmployeeDocumentsPage />} />
          <Route path="/probation-report" element={<ProbationReportPage />} />
          <Route path="/offer-response" element={<OfferResponsePage />} />
          <Route path="/login" element={<Login />} />
          <Route path="/*" element={<Protected />} />
        </Routes>
      </Suspense>
      <Toasts />
    </>
  );
}

export function Protected() {
  const { user, loading } = useAuth();
  if (loading) return <Loading />;
  if (!user) return <Navigate to="/login" replace />;
  return <Shell key={user.id} />;
}
