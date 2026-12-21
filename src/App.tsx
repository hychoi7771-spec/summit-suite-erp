import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { AppLayout } from "@/components/layout/AppLayout";
import Dashboard from "./pages/Dashboard";
import Products from "./pages/Products";

import Tasks from "./pages/Tasks";
import Meetings from "./pages/Meetings";
import Expenses from "./pages/Expenses";
import Sales from "./pages/Sales";
import Promotions from "./pages/Promotions";
import Library from "./pages/Library";
import Notices from "./pages/Notices";
import CalendarPage from "./pages/CalendarPage";
import Broadcasts from "./pages/Broadcasts";
import TeamManagement from "./pages/TeamManagement";
import Approvals from "./pages/Approvals";
import Manual from "./pages/Manual";
import Surveys from "./pages/Surveys";
import PublicVote from "./pages/PublicVote";
import DesignReviews from "./pages/DesignReviews";
import MyProjects from "./pages/MyProjects";
import MyPosts from "./pages/MyPosts";
import Mentions from "./pages/Mentions";
import Drafts from "./pages/Drafts";
import ProjectFolders from "./pages/ProjectFolders";
import Auth from "./pages/Auth";
import AssetsTasks from "./pages/AssetsTasks";
import AssetsDailyReports from "./pages/AssetsDailyReports";
import AssetsApprovals from "./pages/AssetsApprovals";
import Executive from "./pages/Executive";
import StockAlerts from "./pages/StockAlerts";

import OneOnOne from "./pages/OneOnOne";

import Attendance from "./pages/Attendance";

import AccountSettings from "./pages/AccountSettings";
import CompanyHolidays from "./pages/CompanyHolidays";
import DomainStatus from "./pages/DomainStatus";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  return <>{children}</>;
}

/** 행사 현황: 기능 정식 오픈 전까지 관리자(총괄이사) 계정만 접근 가능 */
function CeoOnlyRoute({ children }: { children: React.ReactNode }) {
  const { userRole, loading } = useAuth();
  if (loading) return null;
  if (userRole !== 'general_director') return <Navigate to="/" replace />;
  return <>{children}</>;
}

/** 분석 자산함: 관리이사만 접근 가능 */
function ManagingDirectorOnlyRoute({ children }: { children: React.ReactNode }) {
  const { userRole, loading } = useAuth();
  if (loading) return null;
  if (userRole !== 'managing_director') return <Navigate to="/" replace />;
  return <>{children}</>;
}

function AppRoutes() {
  const { user, loading, isManager } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <Routes>
      <Route
        path="/auth"
        element={
          user ? (
            // 관리자는 로그인 상태에서도 직원 계정 생성 탭 접근 가능
            window.location.search.includes('tab=signup') && isManager ? (
              <Auth />
            ) : (
              <Navigate to="/" replace />
            )
          ) : (
            <Auth />
          )
        }
      />
      <Route path="/vote/:token" element={<PublicVote />} />
      <Route
        path="/*"
        element={
          <ProtectedRoute>
            <AppLayout>
              <Routes>
                <Route path="/" element={<Dashboard />} />
                <Route path="/executive" element={<Executive />} />
                
                <Route path="/products" element={<Products />} />
                <Route path="/tasks" element={<Tasks />} />
                <Route path="/design-reviews" element={<DesignReviews />} />
                <Route path="/meetings" element={<CeoOnlyRoute><Meetings /></CeoOnlyRoute>} />
                <Route path="/expenses" element={<Expenses />} />
                <Route path="/sales" element={<Sales />} />
                <Route path="/promotions" element={<CeoOnlyRoute><Promotions /></CeoOnlyRoute>} />
                <Route path="/library" element={<Library />} />
                <Route path="/notices" element={<Notices />} />
                <Route path="/notices-board" element={<Notices />} />
                <Route path="/calendar" element={<CalendarPage />} />
                <Route path="/approvals" element={<Approvals />} />
                <Route path="/manual" element={<Manual />} />
                <Route path="/surveys" element={<Surveys />} />
                <Route path="/team" element={<TeamManagement />} />
                <Route path="/my-projects" element={<MyProjects />} />
                <Route path="/my-posts" element={<MyPosts />} />
                <Route path="/mentions" element={<Mentions />} />
                <Route path="/drafts" element={<Drafts />} />
                <Route path="/project-folders" element={<ProjectFolders />} />
                <Route path="/daily-report" element={<Navigate to="/tasks" replace />} />
                <Route path="/attendance" element={<Attendance />} />
                <Route path="/business-trips" element={<Navigate to="/approvals?tab=trips" replace />} />
                <Route path="/stock-alerts" element={<StockAlerts />} />
                <Route path="/broadcasts" element={<Broadcasts />} />
                
                <Route path="/one-on-one" element={<OneOnOne />} />
                <Route path="/account" element={<AccountSettings />} />
                <Route path="/company-holidays" element={<CompanyHolidays />} />
                <Route path="/domain-status" element={<DomainStatus />} />
                <Route path="/assets/tasks" element={<ManagingDirectorOnlyRoute><AssetsTasks /></ManagingDirectorOnlyRoute>} />
                <Route path="/assets/daily-reports" element={<ManagingDirectorOnlyRoute><AssetsDailyReports /></ManagingDirectorOnlyRoute>} />
                <Route path="/assets/approvals" element={<ManagingDirectorOnlyRoute><AssetsApprovals /></ManagingDirectorOnlyRoute>} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </AppLayout>
          </ProtectedRoute>
        }
      />
    </Routes>
  );
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
