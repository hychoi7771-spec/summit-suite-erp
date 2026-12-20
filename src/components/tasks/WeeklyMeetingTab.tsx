import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useQuery } from '@tanstack/react-query';
import { addDays, format } from 'date-fns';
import { Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { supabase } from '@/integrations/supabase/client';
import { cn } from '@/lib/utils';
import { STALE_DAYS, STATUS_LABELS } from '@/lib/taskBuckets';
import { fetchWeeklyDone } from '@/lib/taskQueries';
import {
  WEEKLY_METRICS, buildWeeklyCards, weekLabel, weekParam, weekRange, weeklyTotals,
  type WeeklyCard, type WeeklyMetric,
} from '@/lib/weeklyMeeting';

// 직원 정렬: 총괄이사는 항상 맨 마지막
const ROLE_ORDER: Record<string, number> = {
  ceo: 0, managing_director: 1, deputy_gm: 2, md: 3, designer: 4, assistant_manager: 5, staff: 6, general_director: 99,
};

async function fetchRoleRanks(): Promise<Record<string, number>> {
  const [profRes, roleRes] = await Promise.all([
    supabase.from('profiles').select('id, user_id'),
    supabase.from('user_roles').select('user_id, role'),
  ]);
  if (profRes.error) throw profRes.error;
  if (roleRes.error) throw roleRes.error;
  const byUser: Record<string, number> = {};
  (roleRes.data || []).forEach((r: any) => {
    const rank = ROLE_ORDER[r.role] ?? 50;
    // 여러 직급이 있으면 총괄이사(맨 뒤)를 우선하고, 그 외에는 가장 높은 직급
    byUser[r.user_id] = byUser[r.user_id] === undefined ? rank : (rank === 99 || byUser[r.user_id] === 99 ? 99 : Math.min(byUser[r.user_id], rank));
  });
  const out: Record<string, number> = {};
  (profRes.data || []).forEach((p: any) => { out[p.id] = byUser[p.user_id] ?? 50; });
  return out;
}

interface Props {
  liveTasks: any[];
  profiles: any[];
  categories: any[];
  isAdmin: boolean;
  profileId: string | null | undefined;
  weekStart: Date;
  onWeekChange: (value: string | null) => void;
  onTaskClick: (task: any) => void;
}

const metricLabel = (key: WeeklyMetric, isThisWeek: boolean) =>
  key === 'done' ? (isThisWeek ? '이번 주 완료' : '해당 주 완료') : WEEKLY_METRICS.find(m => m.key === key)!.label;

function taskMeta(task: any, metric: WeeklyMetric) {
  if (metric === 'done') {
    const day = task._doneAt ? format(new Date(task._doneAt), 'MM.dd') : '';
    return task._doneSource === 'updated' ? `${day} 변경일 기준` : `${day} 완료`;
  }
  const due = task.due_date ? `마감 ${task.due_date.slice(5).replace('-', '.')}` : '기한 없음';
  return `${STATUS_LABELS[task.status] || task.status} · ${due}`;
}

export default function WeeklyMeetingTab({ liveTasks, profiles, categories, isAdmin, profileId, weekStart, onWeekChange, onTaskClick }: Props) {
  const [open, setOpen] = useState<Record<string, WeeklyMetric | null>>({});
  const thisWeek = weekRange().start;
  const isThisWeek = weekStart.getTime() === thisWeek.getTime();
  const isLastWeek = weekStart.getTime() === addDays(thisWeek, -7).getTime();
  const key = weekParam(weekStart);
  const scopeId = isAdmin ? null : profileId || '__none__';

  const done = useQuery({
    queryKey: ['tasks', 'weekly', key, scopeId],
    queryFn: () => fetchWeeklyDone(weekStart, addDays(weekStart, 7), scopeId),
    staleTime: 60_000,
  });
  const ranks = useQuery({ queryKey: ['tasks', 'weekly-roles'], queryFn: fetchRoleRanks, staleTime: 5 * 60_000, enabled: isAdmin });

  const cards = useMemo(() => {
    const list = buildWeeklyCards({ liveTasks, doneRows: done.data || [], profiles, weekStart, onlyProfileId: isAdmin ? null : profileId || '__none__' });
    const rank = ranks.data || {};
    return list.sort((a, b) => (rank[a.profile.id] ?? 50) - (rank[b.profile.id] ?? 50) || String(a.profile.name_kr || '').localeCompare(String(b.profile.name_kr || ''), 'ko'));
  }, [liveTasks, done.data, profiles, weekStart, isAdmin, profileId, ranks.data]);

  const totals = weeklyTotals(cards);
  const fallbackCount = (done.data || []).filter(t => t._doneSource === 'updated').length;
  const categoryName = (id: string | null) => categories.find(c => c.id === id)?.name || '미분류';

  const print = () => {
    document.body.classList.add('print-weekly');
    const cleanup = () => { document.body.classList.remove('print-weekly'); window.removeEventListener('afterprint', cleanup); };
    window.addEventListener('afterprint', cleanup);
    window.print();
  };

  const doneCell = (n: number) => (done.isLoading ? '…' : done.isError ? '-' : n);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-lg border bg-card p-0.5" role="group" aria-label="주 선택">
          {([['이번 주', isThisWeek, null], ['지난주', isLastWeek, weekParam(addDays(thisWeek, -7))]] as const).map(([label, active, value]) => (
            <Button
              key={label}
              type="button"
              variant="ghost"
              aria-pressed={active}
              onClick={() => onWeekChange(value)}
              className={cn('min-h-11 rounded-md px-4 text-xs font-medium md:min-h-8', active ? 'bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground' : 'text-muted-foreground')}
            >
              {label}
            </Button>
          ))}
        </div>
        <Input
          type="date"
          aria-label="날짜 지정"
          className="h-11 w-40 md:h-9"
          value={key}
          onChange={e => e.target.value && onWeekChange(weekParam(weekRange(new Date(`${e.target.value}T00:00:00`)).start))}
        />
        <span className="text-sm font-medium tabular-nums">{weekLabel(weekStart)}</span>
        <Button type="button" variant="outline" className="ml-auto h-11 gap-2 md:h-9" onClick={print} disabled={done.isLoading}>
          <Printer className="h-4 w-4" />인쇄 · PDF 저장
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-1 rounded-xl border bg-card px-4 py-3 text-sm">
        <span className="text-muted-foreground">{isAdmin ? '전체 팀' : '내 업무'}</span>
        <span>기한 초과 <strong className={cn('tabular-nums', totals.overdue > 0 && 'text-destructive')}>{totals.overdue}</strong></span>
        <span>정체 <strong className="tabular-nums">{totals.stale}</strong></span>
        <span>{isThisWeek ? '이번 주 완료' : '해당 주 완료'} <strong className="tabular-nums">{doneCell(totals.done)}</strong></span>
      </div>

      <p className="text-xs text-muted-foreground">
        읽기 전용 보기입니다. 완료는 선택한 주에 완료로 바뀐 업무이며, 진행 중·기한 초과·정체({STALE_DAYS}일 넘게 변경 없음)는 현재 기준입니다.
        {fallbackCount > 0 && ` 완료 ${fallbackCount}건은 완료 기록이 없어 변경일 기준으로 넣었습니다.`}
      </p>

      {done.isError && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-card p-4 text-sm">
          <span>완료 업무를 불러오지 못했습니다. 완료 건수는 표시하지 않습니다.</span>
          <Button variant="outline" className="h-11 md:h-9" onClick={() => done.refetch()}>다시 시도</Button>
        </div>
      )}

      {cards.length === 0 && !done.isLoading && (
        <p className="py-12 text-center text-sm text-muted-foreground">이 주에 표시할 업무가 없습니다.</p>
      )}

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        {cards.map(card => {
          const active = open[card.profile.id] || null;
          return (
            <section key={card.profile.id} className="min-w-0 rounded-xl border bg-card p-4" aria-label={`${card.profile.name_kr} 주간 업무`}>
              <h3 className="text-sm font-semibold">{card.profile.name_kr}</h3>
              <div className="mt-3 grid grid-cols-5 gap-1">
                {WEEKLY_METRICS.map(m => {
                  const n = card[m.key].length;
                  const label = metricLabel(m.key, isThisWeek);
                  return (
                    <Button
                      key={m.key}
                      type="button"
                      variant="ghost"
                      aria-expanded={active === m.key}
                      aria-label={`${card.profile.name_kr} ${label} ${m.key === 'done' ? doneCell(n) : n}건`}
                      onClick={() => setOpen(o => ({ ...o, [card.profile.id]: active === m.key ? null : m.key }))}
                      className={cn(
                        'flex h-auto min-h-14 min-w-0 flex-col items-center justify-center gap-0.5 whitespace-normal rounded-lg px-1 py-2',
                        active === m.key ? 'bg-primary/10 text-foreground' : 'text-muted-foreground',
                      )}
                    >
                      <span className={cn('text-lg font-semibold tabular-nums text-foreground', m.key === 'overdue' && n > 0 && 'text-destructive')}>
                        {m.key === 'done' ? doneCell(n) : n}
                      </span>
                      <span className="text-center text-[11px] leading-tight">{label}</span>
                    </Button>
                  );
                })}
              </div>
              {active && (
                <ul className="mt-3 divide-y border-t">
                  {card[active].length === 0 && <li className="py-3 text-xs text-muted-foreground">해당 업무가 없습니다.</li>}
                  {card[active].map(task => (
                    <li key={task.id}>
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => onTaskClick(task)}
                        className="flex h-auto min-h-11 w-full flex-col items-start justify-center gap-0.5 whitespace-normal px-1 py-2 text-left"
                      >
                        <span className="w-full break-words text-sm font-medium">{task.title}</span>
                        <span className="text-xs text-muted-foreground">{categoryName(task.category_id)} · {taskMeta(task, active)}</span>
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>

      {createPortal(<WeeklyPrintSheet cards={cards} weekStart={weekStart} isThisWeek={isThisWeek} totals={totals} categoryName={categoryName} scopeLabel={isAdmin ? '전체 팀' : '내 업무'} doneFailed={done.isError} />, document.body)}
    </div>
  );
}

/** 인쇄·PDF 저장용(A4 세로). 화면에서는 숨기고 인쇄할 때만 보인다. */
function WeeklyPrintSheet({ cards, weekStart, isThisWeek, totals, categoryName, scopeLabel, doneFailed }: {
  cards: WeeklyCard[]; weekStart: Date; isThisWeek: boolean; totals: { overdue: number; stale: number; done: number };
  categoryName: (id: string | null) => string; scopeLabel: string; doneFailed: boolean;
}) {
  return (
    <div className="weekly-print-root" data-testid="weekly-print" aria-hidden="true">
      <h1>주간회의 업무 점검</h1>
      <p className="weekly-print-sub">
        {weekLabel(weekStart)} · {scopeLabel} · 기한 초과 {totals.overdue} · 정체 {totals.stale} · 완료 {doneFailed ? '조회 실패' : totals.done}
      </p>
      {cards.map(card => (
        <section key={card.profile.id} className="weekly-print-person">
          <h2>{card.profile.name_kr}</h2>
          <p className="weekly-print-sub">
            {WEEKLY_METRICS.map(m => `${metricLabel(m.key, isThisWeek)} ${card[m.key].length}`).join(' · ')}
          </p>
          {WEEKLY_METRICS.filter(m => card[m.key].length > 0).map(m => (
            <div key={m.key} className="weekly-print-block">
              <h3>{metricLabel(m.key, isThisWeek)} ({card[m.key].length})</h3>
              <ul>
                {card[m.key].map(task => (
                  <li key={task.id}>
                    <span>{task.title}</span>
                    <span className="weekly-print-meta">{categoryName(task.category_id)} · {taskMeta(task, m.key)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
