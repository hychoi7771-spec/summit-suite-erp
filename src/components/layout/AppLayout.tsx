import { ReactNode, useEffect } from 'react';
import { AppSidebar } from './AppSidebar';
import { MobileTabBar } from './MobileTabBar';
import { SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Search, LogOut, Settings, Eye } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { NotificationPanel } from '@/components/notifications/NotificationPanel';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useNavigate } from 'react-router-dom';
import { NoticePopupOnLogin } from '@/components/notices/NoticePopupOnLogin';
import { PendingApprovalToast } from '@/components/approvals/PendingApprovalToast';
import { CEOPendingApprovalDialog } from '@/components/approvals/CEOPendingApprovalDialog';
import { CommandPalette, useCommandPalette } from '@/components/shared/CommandPalette';
import { FeatureUpdatePopup } from '@/components/updates/FeatureUpdatePopup';

interface AppLayoutProps {
  children: ReactNode;
}

export function AppLayout({ children }: AppLayoutProps) {
  const { profile, userRole, realRole, viewAsStaff, setViewAsStaff, signOut } = useAuth();
  const canViewAsStaff =
    realRole === 'ceo' || realRole === 'general_director' || realRole === 'managing_director';
  const navigate = useNavigate();
  const { open: paletteOpen, setOpen: setPaletteOpen } = useCommandPalette();

  const displayName = profile?.name_kr || profile?.name || '사용자';
  const avatar = profile?.avatar || displayName.slice(0, 2).toUpperCase();
  const roleLabels: Record<string, string> = {
    ceo: '대표이사',
    general_director: '이사',
    managing_director: '실장',
    deputy_gm: '부장',
    md: '차장',
    designer: '대리',
    assistant_manager: '주임',
    staff: '사원',
  };
  const roleLabel = userRole ? roleLabels[userRole] || userRole : '사원';

  useEffect(() => {
    // 사내 휴무일 캐시 로드(근태/캘린더에서 즉시 사용)
    import('@/lib/holidays').then(m => m.loadCompanyHolidays(true));
  }, []);

  const isAdmin = userRole === 'ceo' || userRole === 'general_director';

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full">
        <AppSidebar />
        <div className="flex-1 flex flex-col min-w-0">
          {viewAsStaff && (
            <div className="flex items-center justify-center gap-3 bg-warning/15 border-b border-warning/30 px-4 py-2 text-xs">
              <Eye className="h-4 w-4 text-warning" />
              <span className="font-medium">직원 계정 보기 모드 — 메뉴·권한이 일반 사원 기준으로 표시됩니다</span>
              <Button size="sm" variant="outline" className="h-6 px-2 text-xs" onClick={() => setViewAsStaff(false)}>
                관리자 보기로 복귀
              </Button>
            </div>
          )}
          <header className="h-14 flex items-center justify-between border-b border-border bg-card px-4 sticky top-0 z-30">
            <div className="flex items-center gap-3">
              <SidebarTrigger className="text-muted-foreground hover:text-foreground" />
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                className="hidden md:flex items-center gap-2 bg-card border-2 border-border hover:border-primary/50 rounded-xl px-3 py-1.5 transition-colors text-left"
                aria-label="빠른 검색 (Ctrl+K)"
              >
                <Search className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm text-muted-foreground w-48">검색 또는 이동...</span>
                <kbd className="ml-2 hidden lg:inline-flex items-center gap-0.5 text-[10px] font-mono text-muted-foreground/80 bg-background/60 border border-border rounded px-1.5 py-0.5">
                  ⌘K
                </kbd>
              </button>
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                className="md:hidden p-2 rounded-lg hover:bg-muted transition-colors"
                aria-label="검색"
              >
                <Search className="h-5 w-5 text-muted-foreground" />
              </button>
            </div>
            <div className="flex items-center gap-3">
              <NotificationPanel isAdmin={isAdmin} />
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="flex items-center gap-2 hover:bg-muted rounded-lg px-2 py-1 transition-colors">
                    <Avatar className="h-8 w-8 bg-primary">
                      <AvatarFallback className="bg-primary text-primary-foreground text-xs font-medium">
                        {avatar}
                      </AvatarFallback>
                    </Avatar>
                    <div className="hidden md:block text-left">
                      <p className="text-sm font-medium leading-none">{displayName}</p>
                      <p className="text-xs text-muted-foreground">{roleLabel}</p>
                    </div>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel className="font-normal">
                    <p className="text-sm font-medium">{displayName}</p>
                    <p className="text-xs text-muted-foreground">{roleLabel}</p>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {canViewAsStaff && (
                    <>
                      <DropdownMenuItem onClick={() => setViewAsStaff(!viewAsStaff)}>
                        <Eye className="h-4 w-4 mr-2" />
                        {viewAsStaff ? '관리자 보기로 복귀' : '직원 계정 보기 모드'}
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                    </>
                  )}
                  <DropdownMenuItem onClick={() => navigate('/account')}>
                    <Settings className="h-4 w-4 mr-2" /> 계정 관리
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={signOut} className="text-destructive focus:text-destructive">
                    <LogOut className="h-4 w-4 mr-2" /> 로그아웃
                  </DropdownMenuItem>
                </DropdownMenuContent>

              </DropdownMenu>
            </div>
          </header>
          <main className="flex-1 p-4 md:p-6 overflow-auto pb-24 md:pb-6">
            {children}
          </main>
        </div>
      </div>
      <MobileTabBar />
      <NoticePopupOnLogin />
      <PendingApprovalToast />
      <CEOPendingApprovalDialog />
      <FeatureUpdatePopup />
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
    </SidebarProvider>
  );
}
