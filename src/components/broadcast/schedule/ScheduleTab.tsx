import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  addDays, addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, parseISO, startOfMonth, startOfWeek,
} from 'date-fns';
import { ko } from 'date-fns/locale';
import { CalendarClock, ChevronLeft, ChevronRight, ListPlus, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { EmptyState } from '@/components/shared/EmptyState';
import { useIsMobile } from '@/hooks/use-mobile';
import { cn } from '@/lib/utils';
import { BroadcastProject, VISIBILITY_HINT, scheduleViewChannels, sortByChannelProduct } from '@/lib/broadcast';
import {
  BroadcastSchedule, channelShort, channelTone, ddayLabel, formatScheduleTime, groupTimelineByChannel, sortSchedules, toDateString,
  undatedSchedules, upcomingSchedules,
} from '@/lib/broadcastSchedule';
import type { BroadcastScheduleApi } from '@/hooks/useBroadcastSchedules';
import { ScheduleTimeline } from './ScheduleTimeline';
import { HiddenTag } from '../HiddenTag';
import { ScheduleMonthCalendar } from './ScheduleMonthCalendar';

interface Props {
  projects: BroadcastProject[];
  canManage: boolean;
  api: BroadcastScheduleApi;
  onEdit: (s: BroadcastSchedule) => void;
  onCreate: (defaults: { project_id?: string; start_date?: string }) => void;
  onFill: () => void;
  onOpenProject: (id: string) => void;
  onToggleVisibility: (project: BroadcastProject) => void;
  onCopy: (project: BroadcastProject) => void;
}

const ALL = 'all';
const NONE = 'none';

export function ScheduleTab({ projects, canManage, api, onEdit, onCreate, onFill, onOpenProject, onToggleVisibility, onCopy }: Props) {
  const [params, setParams] = useSearchParams();
  const isMobile = useIsMobile();
  const today = toDateString(new Date());
  const [anchor, setAnchor] = useState(today);

  const mode = params.get('sv') === 'calendar' ? 'calendar' : 'timeline';
  const range = params.get('range') === 'month' ? 'month' : 'week';
  /** 타임라인·캘린더에 보일 홈쇼핑사 범위. 기본은 진행 중인 곳만 */
  const scope = params.get('scope') === 'all' ? 'all' : 'active';
  const filters = { channel: params.get('channel') ?? '', corp: params.get('corp') ?? '', assignee: params.get('assignee') ?? '' };
  const setParam = (key: string, value: string | null) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value) next.set(key, value); else next.delete(key);
      return next;
    }, { replace: true });

  const channels = useMemo(() => Array.from(new Set(projects.map((p) => p.channel))), [projects]);
  const corps = useMemo(() => Array.from(new Set(projects.map((p) => p.corp))), [projects]);
  const projectById = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);
  const staffName = (id: string | null) => (id ? api.staff.find((s) => s.id === id)?.name ?? '알 수 없음' : '-');

  const visibleProjects = useMemo(
    () => projects.filter((p) => (!filters.channel || p.channel === filters.channel) && (!filters.corp || p.corp === filters.corp)),
    [projects, filters.channel, filters.corp],
  );
  const visibleSchedules = useMemo(() => {
    const ids = new Set(visibleProjects.map((p) => p.id));
    return api.schedules.filter((s) =>
      ids.has(s.project_id)
      && (!filters.assignee || (filters.assignee === NONE ? !s.assignee_id : s.assignee_id === filters.assignee)));
  }, [api.schedules, visibleProjects, filters.assignee]);

  const upcoming = useMemo(() => upcomingSchedules(visibleSchedules, today), [visibleSchedules, today]);
  const undated = useMemo(() => undatedSchedules(visibleSchedules), [visibleSchedules]);
  // 다가오는 마감과 날짜 미정은 전 채널을 보이고, 타임라인·캘린더·범례만 아래 채널로 좁힌다
  const viewChannels = useMemo(
    () => scheduleViewChannels(projects, scope, filters.channel),
    [projects, scope, filters.channel],
  );
  const viewProjects = useMemo(() => {
    const shown = new Set(viewChannels);
    return visibleProjects.filter((p) => shown.has(p.channel));
  }, [visibleProjects, viewChannels]);
  const viewSchedules = useMemo(() => {
    const ids = new Set(viewProjects.map((p) => p.id));
    return visibleSchedules.filter((s) => ids.has(s.project_id));
  }, [visibleSchedules, viewProjects]);
  // 홈쇼핑사 → 상품 묶음. 가까운 미완료 일정이 있는 곳부터
  const timelineGroups = useMemo(() => groupTimelineByChannel(viewProjects, viewSchedules), [viewProjects, viewSchedules]);
  // 날짜 미정은 홈쇼핑사 → 상품 → 일정명 순
  const undatedSorted = useMemo(() => {
    const order = new Map(sortByChannelProduct(projects).map((p, i) => [p.id, i]));
    return [...undated].sort((a, b) =>
      (order.get(a.project_id) ?? 0) - (order.get(b.project_id) ?? 0) || a.title.localeCompare(b.title, 'ko'));
  }, [undated, projects]);

  const anchorDate = parseISO(anchor);
  const monthView = mode === 'calendar' || range === 'month';
  const days = useMemo(() => {
    const interval = mode === 'calendar'
      ? { start: startOfWeek(startOfMonth(anchorDate)), end: endOfWeek(endOfMonth(anchorDate)) }
      : range === 'month'
        ? { start: startOfMonth(anchorDate), end: endOfMonth(anchorDate) }
        : { start: startOfWeek(anchorDate), end: endOfWeek(anchorDate) };
    return eachDayOfInterval(interval).map(toDateString);
  }, [anchor, mode, range]); // eslint-disable-line react-hooks/exhaustive-deps
  const rangeLabel = monthView
    ? format(anchorDate, 'yyyy년 M월')
    : `${format(parseISO(days[0]), 'M월 d일')} – ${format(parseISO(days[days.length - 1]), 'M월 d일')}`;
  const step = (dir: 1 | -1) => setAnchor(toDateString(monthView ? addMonths(anchorDate, dir) : addDays(anchorDate, dir * 7)));

  const filterSelect = (key: 'channel' | 'corp', label: string, options: string[]) => (
    <Select value={filters[key] || ALL} onValueChange={(v) => setParam(key, v === ALL ? null : v)}>
      <SelectTrigger className="w-full sm:w-40" aria-label={`${label} 필터`}><SelectValue /></SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>{label} 전체</SelectItem>
        {options.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}
      </SelectContent>
    </Select>
  );

  const channelTag = (project: BroadcastProject | undefined) => {
    if (!project) return null;
    const tone = channelTone(project.channel, channels);
    return (
      <span className="inline-flex items-center gap-1.5 text-sm whitespace-nowrap">
        <span className={cn('h-2.5 w-2.5 rounded-full', tone.dot)} aria-hidden />
        <span className={cn('font-bold', tone.text)}>{project.channel}</span>
      </span>
    );
  };

  if (api.isError) {
    return (
      <EmptyState icon={CalendarClock} tone="rose" title="일정을 불러오지 못했습니다"
        action={{ label: '다시 시도', onClick: () => api.refetch() }} />
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2">
        {filterSelect('channel', '채널', channels)}
        {filterSelect('corp', '법인', corps)}
        <Select value={filters.assignee || ALL} onValueChange={(v) => setParam('assignee', v === ALL ? null : v)}>
          <SelectTrigger className="w-full sm:w-40" aria-label="담당자 필터"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>담당자 전체</SelectItem>
            <SelectItem value={NONE}>담당자 없음</SelectItem>
            {api.staff.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
          </SelectContent>
        </Select>
        {canManage && (
          <div className="flex gap-2 sm:ml-auto">
            <Button variant="outline" onClick={onFill}><ListPlus className="h-4 w-4 mr-1.5" />준비 일정 채우기</Button>
            <Button onClick={() => onCreate({})}><Plus className="h-4 w-4 mr-1.5" />일정 추가</Button>
          </div>
        )}
      </div>

      <section aria-label="다가오는 마감" className="rounded-xl border border-border/70 bg-card">
        <div className="flex items-baseline justify-between px-4 pt-3 pb-2">
          <h2 className="text-sm font-bold">다가오는 마감 <span className="text-muted-foreground font-medium">{upcoming.length}</span></h2>
          <p className="text-xs text-muted-foreground">지난 미완료 + 앞으로 7일</p>
        </div>
        {api.isLoading ? (
          <p className="px-4 pb-4 text-sm text-muted-foreground">일정을 불러오는 중입니다.</p>
        ) : upcoming.length === 0 ? (
          <p className="px-4 pb-4 text-sm text-muted-foreground">7일 안에 예정된 일정이 없습니다.</p>
        ) : (
          <ul className="divide-y divide-border/60 border-t border-border/60">
            {upcoming.map((s) => {
              const project = projectById.get(s.project_id);
              const overdue = s.start_date! < today;
              const isToday = s.start_date === today;
              return (
                <li key={s.id} className="flex items-center gap-3 px-4 py-2.5">
                  <span className={cn(
                    'shrink-0 w-14 text-center rounded-md border px-1 py-0.5 text-xs font-bold tabular-nums',
                    overdue ? 'bg-destructive/10 text-destructive border-destructive/30'
                      : isToday ? 'bg-primary/10 text-primary border-primary/30' : 'bg-muted text-foreground border-border',
                  )}>
                    {ddayLabel(s.start_date!, today)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onEdit(s)}
                    aria-label={`${project?.channel ?? ''} ${project?.product ?? ''} ${s.title} ${canManage ? '편집' : '보기'}`}
                    className={cn('min-w-0 flex-1 text-left rounded-md hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring px-1 py-0.5', project && !project.is_visible && 'opacity-60')}
                  >
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      {channelTag(project)}
                      <span className="text-sm font-medium">{project?.product}</span>
                      {project && !project.is_visible && <HiddenTag />}
                    </span>
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                      <span className="text-sm font-semibold">{s.title}</span>
                      {s.date_status === '확인 필요' && (
                        <span className="text-[11px] font-semibold border border-dashed border-muted-foreground/60 text-muted-foreground rounded px-1">날짜 확인 필요</span>
                      )}
                      {overdue && <span className="text-[11px] font-semibold text-destructive">지남</span>}
                    </span>
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5 text-xs text-muted-foreground">
                      <span className="tabular-nums">{format(parseISO(s.start_date!), 'M/d (EEE)', { locale: ko })}{s.start_time ? ` ${formatScheduleTime(s.start_time)}` : ''}</span>
                      <span>담당 {staffName(s.assignee_id)}</span>
                    </span>
                  </button>
                  <label className="shrink-0 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Checkbox
                      aria-label={`${s.title} 완료 처리`}
                      checked={s.status === '완료'}
                      disabled={!canManage}
                      onCheckedChange={() => api.toggleDone(s)}
                    />
                    <span className="hidden sm:inline">완료</span>
                  </label>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-label="일정 보기" className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <ToggleGroup type="single" value={mode} onValueChange={(v) => v && setParam('sv', v === 'calendar' ? 'calendar' : null)} aria-label="보기 방식">
            <ToggleGroupItem value="timeline">타임라인</ToggleGroupItem>
            <ToggleGroupItem value="calendar">월 캘린더</ToggleGroupItem>
          </ToggleGroup>
          {mode === 'timeline' && (
            <ToggleGroup type="single" value={range} onValueChange={(v) => v && setParam('range', v === 'month' ? 'month' : null)} aria-label="기간">
              <ToggleGroupItem value="week">주</ToggleGroupItem>
              <ToggleGroupItem value="month">월</ToggleGroupItem>
            </ToggleGroup>
          )}
          <ToggleGroup
            type="single"
            value={scope}
            disabled={!!filters.channel}
            onValueChange={(v) => v && setParam('scope', v === 'all' ? 'all' : null)}
            aria-label="표시할 홈쇼핑사"
          >
            <ToggleGroupItem value="active">진행 중 홈쇼핑사</ToggleGroupItem>
            <ToggleGroupItem value="all">전체</ToggleGroupItem>
          </ToggleGroup>
          <div className="flex items-center gap-1 ml-auto">
            <Button variant="outline" size="icon" className="h-9 w-9" aria-label="이전 기간" onClick={() => step(-1)}><ChevronLeft className="h-4 w-4" /></Button>
            <span className="text-sm font-semibold tabular-nums min-w-[9.5rem] text-center" aria-live="polite">{rangeLabel}</span>
            <Button variant="outline" size="icon" className="h-9 w-9" aria-label="다음 기간" onClick={() => step(1)}><ChevronRight className="h-4 w-4" /></Button>
            <Button variant="outline" size="sm" onClick={() => setAnchor(today)}>오늘</Button>
          </div>
        </div>

        <p className="text-xs text-muted-foreground">
          {filters.channel
            ? `채널 필터에서 고른 ${filters.channel}만 표시합니다.`
            : scope === 'active'
              ? '거래개설·QA부터 사후관리 단계의 방송 건이 있는 홈쇼핑사만 표시합니다. 다가오는 마감과 날짜 미정은 전체 채널을 보여줍니다.'
              : '모든 홈쇼핑사를 표시합니다.'}
          {canManage && ` ${VISIBILITY_HINT}.`}
        </p>

        <ul aria-label="채널 범례" className="flex flex-wrap gap-x-3 gap-y-1">
          {viewChannels.map((c) => {
            const tone = channelTone(c, channels);
            return (
              <li key={c} className="inline-flex items-center gap-1.5 text-xs">
                <span className={cn('h-2.5 w-2.5 rounded-full', tone.dot)} aria-hidden />
                <span className={cn('font-bold', tone.text)}>{channelShort(c)}</span>
                <span className="text-muted-foreground">{c}</span>
              </li>
            );
          })}
        </ul>

        {mode === 'timeline' ? (
          timelineGroups.length === 0 ? (
            <EmptyState
              icon={CalendarClock}
              title={scope === 'active' && !filters.channel && viewChannels.length === 0 ? '진행 중인 홈쇼핑사가 없습니다' : '조건에 맞는 방송 건이 없습니다'}
              description={scope === 'active' && !filters.channel ? '「전체」로 바꾸면 모든 홈쇼핑사를 볼 수 있습니다.' : undefined}
            />
          ) : (
            <ScheduleTimeline
              groups={timelineGroups}
              schedules={viewSchedules}
              days={days}
              today={today}
              channels={channels}
              compact={range === 'month'}
              narrow={isMobile}
              canManage={canManage}
              draggable={canManage && !isMobile}
              onEdit={onEdit}
              onCreate={onCreate}
              onMove={api.move}
              onOpenProject={onOpenProject}
              onToggleVisibility={canManage ? onToggleVisibility : undefined}
              onCopy={canManage ? onCopy : undefined}
            />
          )
        ) : (
          <ScheduleMonthCalendar
            projects={projects}
            schedules={viewSchedules}
            days={days}
            month={anchor.slice(0, 7)}
            today={today}
            channels={channels}
            canManage={canManage}
            draggable={canManage && !isMobile}
            onEdit={onEdit}
            onCreate={onCreate}
            onMove={api.move}
          />
        )}
        {canManage && (
          <p className="text-xs text-muted-foreground">
            {isMobile ? '일정을 누르면 편집 창이 열립니다.' : '일정을 끌어 다른 날짜로 옮기거나, 눌러서 편집할 수 있습니다. 빈 날짜를 누르면 새 일정을 추가합니다.'}
          </p>
        )}
      </section>

      <section aria-label="날짜 미정 일정" className="rounded-xl border border-border/70 bg-card">
        <h2 className="text-sm font-bold px-4 pt-3 pb-2">날짜 미정 <span className="text-muted-foreground font-medium">{undated.length}</span></h2>
        {undated.length === 0 ? (
          <p className="px-4 pb-4 text-sm text-muted-foreground">날짜가 정해지지 않은 일정이 없습니다.</p>
        ) : (
          <ul className="divide-y divide-border/60 border-t border-border/60">
            {undatedSorted.map((s) => {
              const project = projectById.get(s.project_id);
              return (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => onEdit(s)}
                    aria-label={`${project?.channel ?? ''} ${project?.product ?? ''} ${s.title} 날짜 미정 ${canManage ? '편집' : '보기'}`}
                    className={cn('w-full text-left px-4 py-2.5 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring', project && !project.is_visible && 'opacity-60')}
                  >
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      {channelTag(project)}
                      <span className="text-sm font-medium">{project?.product}</span>
                      {project && !project.is_visible && <HiddenTag />}
                    </span>
                    <span className={cn('block mt-0.5 text-sm font-semibold', s.status === '완료' && 'line-through text-muted-foreground')}>{s.title}</span>
                    <span className="flex flex-wrap items-center gap-x-2 mt-0.5 text-xs text-muted-foreground">
                      <span>{s.kind}</span>
                      <span>담당 {staffName(s.assignee_id)}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
