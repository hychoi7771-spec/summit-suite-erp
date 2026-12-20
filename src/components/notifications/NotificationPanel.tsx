import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Check, ChevronDown, ChevronRight, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Switch } from '@/components/ui/switch';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { countUnread, useNotifications } from '@/hooks/useNotifications';
import {
  NOTIFICATION_TABS, formatBadgeCount, groupNotifications, notificationTarget, typeLabel,
  type NotificationGroup, type NotificationRow, type NotificationTab,
} from '@/lib/notificationGroups';

type Confirm =
  | { kind: 'tab'; tab: NotificationTab; count: number; before: string }
  | { kind: 'group'; title: string; ids: string[] };

const when = (iso: string) => new Date(iso).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });

export function NotificationPanel({ isAdmin }: { isAdmin: boolean }) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<NotificationTab>('all');
  const [includeRead, setIncludeRead] = useState(false);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [busy, setBusy] = useState(false);
  const n = useNotifications({ open, tab, includeRead });

  const groups = useMemo(() => groupNotifications(n.rows), [n.rows]);
  const tabCount = (key: NotificationTab) => (key === 'all' ? n.unreadTotal : n.tabCounts?.[key]);
  const currentUnread = tabCount(tab) ?? 0;
  const tabLabel = NOTIFICATION_TABS.find(t => t.key === tab)!.label;

  const openItem = async (row: NotificationRow) => {
    if (!row.is_read) n.markRead([row.id]);
    setOpen(false);
    navigate(notificationTarget(row));
  };

  const askTabRead = async () => {
    if (!n.userId) return;
    const before = new Date().toISOString();
    try {
      const count = await countUnread(n.userId, tab, before);
      if (count === 0) { toast({ title: '안 읽은 알림이 없습니다' }); return; }
      setConfirm({ kind: 'tab', tab, count, before });
    } catch {
      toast({ title: '알림 건수를 확인하지 못했습니다', variant: 'destructive' });
    }
  };

  const runConfirm = async () => {
    if (!confirm) return;
    setBusy(true);
    const ok = confirm.kind === 'tab' ? await n.markTabRead(confirm.tab, confirm.before) : await n.markRead(confirm.ids);
    setBusy(false);
    setConfirm(null);
    toast(ok ? { title: '읽음으로 표시했습니다' } : { title: '읽음 처리하지 못했습니다', variant: 'destructive' });
  };

  const toggle = (key: string) => setExpanded(prev => {
    const next = new Set(prev);
    if (next.has(key)) next.delete(key); else next.add(key);
    return next;
  });

  const renderItem = (row: NotificationRow, nested = false) => (
    <li key={row.id} className={cn('group relative flex items-stretch', !row.is_read && 'bg-primary/5', nested && 'pl-6')}>
      <button
        type="button"
        onClick={() => openItem(row)}
        className="min-h-11 min-w-0 flex-1 px-3 py-2 text-left hover:bg-muted/60"
      >
        {!nested && (
          <span className="flex items-center gap-2">
            <span className="min-w-0 break-words text-xs font-medium">{row.title}</span>
            {tab === 'all' && <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">{typeLabel(row.type)}</span>}
          </span>
        )}
        {row.message && <span className="mt-0.5 block whitespace-pre-line break-words text-xs text-muted-foreground">{row.message}</span>}
        <span className="mt-1 block text-[10px] text-muted-foreground">{when(row.created_at)}</span>
      </button>
      {isAdmin && (
        <button
          type="button"
          aria-label="알림 삭제"
          onClick={() => n.remove(row.id)}
          className="flex w-11 shrink-0 items-center justify-center text-muted-foreground hover:text-foreground md:opacity-0 md:group-hover:opacity-100 md:focus:opacity-100"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      )}
    </li>
  );

  const renderGroup = (g: NotificationGroup) => {
    if (g.items.length === 1) return renderItem(g.items[0]);
    const isOpen = expanded.has(g.key);
    const unreadIds = g.items.filter(i => !i.is_read).map(i => i.id);
    return (
      <li key={g.key} className={cn(g.unread > 0 && 'bg-primary/5')}>
        <div className="flex items-stretch">
          <button
            type="button"
            aria-expanded={isOpen}
            onClick={() => toggle(g.key)}
            className="flex min-h-11 min-w-0 flex-1 items-center gap-2 px-3 py-2 text-left hover:bg-muted/60"
          >
            {isOpen ? <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />}
            <span className="min-w-0">
              <span className="block break-words text-xs font-medium">{g.title} <span className="tabular-nums">{g.items.length}건</span></span>
              <span className="block text-[10px] text-muted-foreground">
                {when(g.items[g.items.length - 1].created_at)} ~ {when(g.items[0].created_at)}
              </span>
            </span>
          </button>
          {unreadIds.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              className="h-auto min-h-11 shrink-0 gap-1 rounded-none px-3 text-xs"
              onClick={() => setConfirm({ kind: 'group', title: g.title, ids: unreadIds })}
            >
              <Check className="h-3.5 w-3.5" />묶음 읽음
            </Button>
          )}
        </div>
        {isOpen && <ul className="divide-y divide-border/50 border-t border-border/50">{g.items.map(i => renderItem(i, true))}</ul>}
      </li>
    );
  };

  return (
    <>
      <Popover open={open} onOpenChange={v => { if (!v && confirm) return; setOpen(v); }}>
        <PopoverTrigger asChild>
          <button
            className={cn('relative rounded-xl p-2.5 transition-colors', n.unreadTotal > 0 ? 'bg-primary/10 hover:bg-primary/15' : 'hover:bg-muted')}
            aria-label={n.unreadTotal > 0 ? `읽지 않은 알림 ${n.unreadTotal}개` : '알림'}
          >
            <Bell className={cn('h-6 w-6', n.unreadTotal > 0 ? 'text-primary' : 'text-muted-foreground')} />
            {n.unreadTotal > 0 && (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-primary px-1 text-[11px] font-bold tabular-nums text-primary-foreground ring-2 ring-card">
                {formatBadgeCount(n.unreadTotal)}
              </span>
            )}
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-[min(26rem,calc(100vw-1rem))] p-0" align="end">
          <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
            <p className="text-sm font-semibold">알림</p>
            <label className="flex min-h-11 items-center gap-2 text-xs text-muted-foreground">
              읽은 알림 포함
              <Switch checked={includeRead} onCheckedChange={setIncludeRead} aria-label="읽은 알림 포함" />
            </label>
          </div>

          <div className="flex gap-1 overflow-x-auto border-b border-border px-2 py-1" role="tablist" aria-label="알림 유형">
            {NOTIFICATION_TABS.map(t => {
              const count = tabCount(t.key);
              return (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  aria-selected={tab === t.key}
                  onClick={() => { setTab(t.key); setExpanded(new Set()); }}
                  className={cn(
                    'flex min-h-11 shrink-0 items-center gap-1 rounded-md px-2 text-xs font-medium',
                    tab === t.key ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted',
                  )}
                >
                  {t.label}
                  {!!count && <span className="tabular-nums">{formatBadgeCount(count)}</span>}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-1 text-xs text-muted-foreground">
            <span>{tabLabel} 안 읽음 <span className="tabular-nums text-foreground">{currentUnread.toLocaleString()}</span>건</span>
            <Button type="button" variant="ghost" className="h-11 px-2 text-xs md:h-8" disabled={currentUnread === 0} onClick={askTabRead}>
              모두 읽음
            </Button>
          </div>

          <div className="max-h-[60vh] overflow-y-auto">
            {n.loading && <p className="py-6 text-center text-sm text-muted-foreground">불러오는 중</p>}
            {n.error && (
              <div className="flex items-center justify-between gap-2 px-3 py-4 text-sm">
                <span>알림을 불러오지 못했습니다.</span>
                <Button variant="outline" size="sm" onClick={n.retry}>다시 시도</Button>
              </div>
            )}
            {!n.loading && !n.error && groups.length === 0 && (
              <p className="py-6 text-center text-sm text-muted-foreground">{includeRead ? '알림이 없습니다' : '안 읽은 알림이 없습니다'}</p>
            )}
            <ul className="divide-y divide-border/50">{groups.map(renderGroup)}</ul>
            {groups.length > 0 && (
              <div className="border-t border-border/50 px-3 py-2 text-center text-[11px] text-muted-foreground">
                묶음 건수는 불러온 {n.rows.length.toLocaleString()}건 기준입니다.
                {n.hasMore && (
                  <Button type="button" variant="ghost" className="mt-1 h-11 w-full text-xs" disabled={n.loadingMore} onClick={n.loadMore}>
                    {n.loadingMore ? '불러오는 중' : '이전 알림 더 보기'}
                  </Button>
                )}
              </div>
            )}
          </div>
        </PopoverContent>
      </Popover>

      <AlertDialog open={!!confirm} onOpenChange={v => { if (!v && !busy) setConfirm(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>읽음으로 표시</AlertDialogTitle>
            <AlertDialogDescription>
              {confirm?.kind === 'tab' && `${NOTIFICATION_TABS.find(t => t.key === confirm.tab)!.label} 탭의 안 읽은 내 알림 ${confirm.count.toLocaleString()}건을 읽음으로 표시합니다.`}
              {confirm?.kind === 'group' && `"${confirm.title}" 묶음의 안 읽은 내 알림 ${confirm.ids.length.toLocaleString()}건을 읽음으로 표시합니다.`}
              {' '}다른 사람의 알림은 바뀌지 않습니다.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>취소</AlertDialogCancel>
            <AlertDialogAction disabled={busy} onClick={e => { e.preventDefault(); runConfirm(); }}>읽음으로 표시</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
