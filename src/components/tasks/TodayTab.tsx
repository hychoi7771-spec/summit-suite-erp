import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronRight, Repeat } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { EmptyState } from '@/components/shared/EmptyState';
import { cn } from '@/lib/utils';
import {
  STALE_DAYS, STATUS_LABELS, STATUS_ORDER, TODAY_BUCKET_LABELS, TODAY_BUCKET_ORDER,
  isStaleTask, type TodayBucket,
} from '@/lib/taskBuckets';
import DueDateButton, { dueLabel } from './DueDateButton';
import type { TaskCategory } from './types';

const PAGE = 50;

interface Props {
  buckets: Record<TodayBucket, any[]>;
  profiles: any[];
  categories: TaskCategory[];
  isAdmin: boolean;
  scope: 'mine' | 'team';
  onScopeChange: (s: 'mine' | 'team') => void;
  canEdit: (task: any) => boolean;
  onOpen: (task: any) => void;
  onStatusChange: (task: any, status: string) => void;
  onDueChange: (task: any, date: string) => Promise<unknown> | void;
  /** 요약 줄에서 누른 묶음: 펼치고 그 위치로 이동한다 */
  focus: { bucket: TodayBucket; at: number } | null;
  staleOnly: boolean;
  onShowAll: () => void;
  /** 이 업무 내용으로 반복 템플릿 창을 연다 */
  onMakeRepeat: (task: any) => void;
}

export default function TodayTab({
  buckets, profiles, categories, isAdmin, scope, onScopeChange, canEdit, onOpen, onStatusChange, onDueChange, focus, staleOnly, onShowAll, onMakeRepeat,
}: Props) {
  const [collapsed, setCollapsed] = useState<Set<TodayBucket>>(() => new Set<TodayBucket>(['later']));
  const [limits, setLimits] = useState<Partial<Record<TodayBucket, number>>>({});
  const refs = useRef<Partial<Record<TodayBucket, HTMLElement | null>>>({});

  useEffect(() => {
    if (!focus) return;
    setCollapsed(prev => { const n = new Set(prev); n.delete(focus.bucket); return n; });
    const el = refs.current[focus.bucket];
    if (el) requestAnimationFrame(() => el.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }));
  }, [focus]);

  const toggle = (b: TodayBucket) => setCollapsed(prev => {
    const n = new Set(prev);
    if (n.has(b)) n.delete(b); else n.add(b);
    return n;
  });

  const shownBuckets: typeof buckets = staleOnly ? { overdue: [], today: [], week: [], ongoing: [], stale: Object.values(buckets).flat().filter(t => isStaleTask(t)), later: [] } : buckets;
  const total = TODAY_BUCKET_ORDER.reduce((sum, b) => sum + shownBuckets[b].length, 0);
  const nameOf = (id: string | null) => profiles.find(p => p.id === id)?.name_kr || '미배정';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {scope === 'team' ? '전체 팀' : '내 업무'} 표시 업무 <span className="font-semibold text-foreground tabular-nums">{total}</span>건
        </p>
        {staleOnly && <Button variant="ghost" className="min-h-11" onClick={onShowAll}>전체 묶음 보기</Button>}
        {isAdmin && (
          <div className="inline-flex rounded-lg border bg-card p-0.5" role="group" aria-label="표시 범위">
            {([['mine', '내 업무'], ['team', '전체 팀']] as const).map(([key, label]) => (
              <Button variant="ghost"
                key={key}
                type="button"
                aria-pressed={scope === key}
                onClick={() => onScopeChange(key)}
                className={cn(
                  'min-h-11 rounded-md px-4 text-xs font-medium transition-colors md:min-h-8',
                  scope === key ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {label}
              </Button>
            ))}
          </div>
        )}
      </div>

      {total === 0 && (
        <p className="py-12 text-center text-sm text-muted-foreground">표시할 미완료 업무가 없습니다.</p>
      )}

      {TODAY_BUCKET_ORDER.map(bucket => {
        const items = shownBuckets[bucket];
        if (items.length === 0) return null;
        const isCollapsed = collapsed.has(bucket);
        const limit = limits[bucket] ?? PAGE;
        const isStaleBucket = bucket === 'stale';
        return (
          <section
            key={bucket}
            ref={el => { refs.current[bucket] = el; }}
            className="scroll-mt-20 overflow-hidden border-b bg-background"
            aria-label={TODAY_BUCKET_LABELS[bucket]}
          >
            <Button variant="ghost"
              type="button"
              onClick={() => toggle(bucket)}
              aria-expanded={!isCollapsed}
              className="flex min-h-11 w-full justify-start items-center gap-2 px-3 text-left hover:bg-muted/40"
            >
              {isCollapsed ? <ChevronRight className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
              <span className={cn('text-sm font-semibold', bucket === 'overdue' && 'text-destructive')}>{TODAY_BUCKET_LABELS[bucket]}</span>
              <span className="text-xs tabular-nums text-muted-foreground">{items.length}</span>
              {isStaleBucket && <span className="ml-auto text-xs text-muted-foreground">{STALE_DAYS}일 넘게 변경 없음</span>}
            </Button>

            {!isCollapsed && (
              <ul className="divide-y border-t">
                {items.slice(0, limit).map(task => {
                  const editable = canEdit(task);
                  const cat = categories.find(c => c.id === task.category_id);
                  const stale = isStaleTask(task);
                  return (
                    <li key={task.id} className="flex flex-col gap-2 px-3 py-2 md:flex-row md:items-center md:gap-3 md:py-1.5">
                      <Button variant="ghost"
                        type="button"
                        onClick={() => onOpen(task)}
                        className="flex h-auto min-h-11 min-w-0 flex-1 flex-col items-start whitespace-normal justify-center gap-0.5 text-left md:min-h-8 md:flex-row md:items-center md:justify-start md:gap-3"
                      >
                        <span className="min-w-0 w-full truncate text-sm font-medium md:w-auto md:flex-1">{task.title}</span>
                        <span className="flex min-w-0 flex-wrap items-center gap-2 text-xs text-muted-foreground md:contents">
                          <span className="max-w-20 truncate md:w-20">{nameOf(task.assignee_id)}</span>
                          <span className="flex min-w-0 items-center gap-1.5 md:w-28">
                            {cat ? (
                              <>
                                <span className="h-2 w-2 shrink-0 rounded-full bg-primary" />
                                <span className="truncate">{cat.name}</span>
                              </>
                            ) : <span className="truncate">미분류</span>}
                          </span>
                          {stale && !isStaleBucket && <span className="text-[11px] md:inline">· {STALE_DAYS}일 넘게 변경 없음</span>}
                          {isStaleBucket && <span className="max-w-24 truncate md:w-24">{dueLabel(task).text}</span>}
                        </span>
                      </Button>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <DueDateButton
                          task={task}
                          canEdit={editable}
                          onChange={date => onDueChange(task, date)}
                          triggerLabel={isStaleBucket ? '마감일 다시 잡기' : undefined}
                          className={cn('min-w-0 flex-1 md:flex-none', !isStaleBucket && 'md:w-36')}
                        />
                        {editable ? (
                          <Select value={task.status} onValueChange={v => onStatusChange(task, v)}>
                            <SelectTrigger aria-label={`${task.title} 상태 변경`} className="h-11 w-[104px] shrink-0 text-xs md:h-8">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {STATUS_ORDER.map(s => <SelectItem key={s} value={s}>{STATUS_LABELS[s]}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        ) : (
                          <span className="inline-flex h-8 w-[104px] shrink-0 items-center rounded-md bg-muted px-3 text-xs text-muted-foreground">
                            {STATUS_LABELS[task.status] || task.status}
                          </span>
                        )}
                        {!task.is_design_request && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-11 w-11 shrink-0 text-muted-foreground md:h-8 md:w-8"
                            title="반복 업무로 만들기"
                            aria-label={`${task.title} 반복 업무로 만들기`}
                            onClick={() => onMakeRepeat(task)}
                          >
                            <Repeat className="h-3.5 w-3.5" />
                          </Button>
                        )}
                        {isStaleBucket && editable && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-11 shrink-0 gap-1.5 px-3 text-xs md:h-8"
                            onClick={() => onStatusChange(task, 'done')}
                          >
                            <Check className="h-3.5 w-3.5" />완료 처리
                          </Button>
                        )}
                      </div>
                    </li>
                  );
                })}
                {items.length > limit && (
                  <li>
                    <Button variant="ghost"
                      type="button"
                      onClick={() => setLimits(l => ({ ...l, [bucket]: limit + PAGE }))}
                      className="min-h-11 w-full px-3 text-xs font-medium text-muted-foreground hover:bg-muted/40 hover:text-foreground"
                    >
                      {items.length - limit}건 더 보기
                    </Button>
                  </li>
                )}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
