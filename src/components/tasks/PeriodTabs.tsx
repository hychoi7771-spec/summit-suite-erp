import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { Button } from '@/components/ui/button';
import GanttChart from './GanttChart';
import TaskCalendarView from './TaskCalendarView';
import { fetchDoneByDueRange, fetchDoneOverlappingRange } from '@/lib/taskQueries';
import type { TaskCategory } from './types';

/** 불러온 목록과 기간 조회 결과를 합친다. 같은 업무는 화면에서 방금 바뀐 쪽(불러온 목록)을 쓴다. */
function mergeTasks(live: any[], period: any[]) {
  const ids = new Set(live.map(t => t.id));
  return [...live, ...period.filter(t => !ids.has(t.id))];
}

function PeriodStatus({ query, count }: { query: { isLoading: boolean; isError: boolean; refetch: () => void }; count: number }) {
  if (query.isError) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs">
        <span>이 기간의 이전 완료 업무를 불러오지 못했습니다. 지금은 미완료와 최근 완료 업무만 표시됩니다.</span>
        <Button variant="outline" size="sm" className="h-11 md:h-8" onClick={() => query.refetch()}>다시 시도</Button>
      </div>
    );
  }
  return (
    <p className="text-xs text-muted-foreground">
      {query.isLoading ? '이 기간의 이전 완료 업무를 불러오는 중' : `이 기간의 이전 완료 업무 ${count.toLocaleString()}건 포함`}
    </p>
  );
}

interface CommonProps {
  /** 불러온 목록 전체(미완료 + 최근 완료) */
  liveTasks: any[];
  matches: (task: any) => boolean;
  onTaskClick: (task: any) => void;
}

export function CalendarTab({ liveTasks, matches, onTaskClick }: CommonProps) {
  const [range, setRange] = useState<{ from: string; to: string } | null>(null);
  const query = useQuery({
    queryKey: ['tasks', 'range', 'calendar', range?.from, range?.to],
    queryFn: () => range ? fetchDoneByDueRange(range.from, range.to) : Promise.resolve([]),
    enabled: !!range,
  });
  const liveIds = useMemo(() => new Set(liveTasks.map(t => t.id)), [liveTasks]);
  const extra = (query.data || []).filter(t => !liveIds.has(t.id));
  const tasks = useMemo(() => mergeTasks(liveTasks, query.data || []).filter(matches), [liveTasks, query.data, matches]);

  return (
    <div className="space-y-2">
      <PeriodStatus query={query} count={extra.length} />
      <TaskCalendarView
        tasks={tasks}
        selectedProject="all"
        selectedCategory="all"
        onTaskClick={onTaskClick}
        onRangeChange={(start, end) => {
          const from = format(start, 'yyyy-MM-dd');
          const to = format(end, 'yyyy-MM-dd');
          setRange(r => (r && r.from === from && r.to === to ? r : { from, to }));
        }}
      />
    </div>
  );
}

export function GanttTab({ liveTasks, matches, onTaskClick, profiles, categories }: CommonProps & { profiles: any[]; categories: TaskCategory[] }) {
  const [range, setRange] = useState<{ start: Date; end: Date } | null>(null);
  const query = useQuery({
    queryKey: ['tasks', 'range', 'gantt', range?.start.getTime(), range?.end.getTime()],
    queryFn: () => range ? fetchDoneOverlappingRange(range.start, range.end) : Promise.resolve([]),
    enabled: !!range,
  });
  const liveIds = useMemo(() => new Set(liveTasks.map(t => t.id)), [liveTasks]);
  const extra = (query.data || []).filter(t => !liveIds.has(t.id));
  const tasks = useMemo(() => mergeTasks(liveTasks, query.data || []).filter(matches), [liveTasks, query.data, matches]);

  return (
    <div className="space-y-2">
      <PeriodStatus query={query} count={extra.length} />
      <GanttChart
        tasks={tasks}
        profiles={profiles}
        categories={categories}
        selectedProject="all"
        selectedCategory="all"
        onTaskClick={onTaskClick}
        onRangeChange={(start, end) => {
          setRange(r => (r && r.start.getTime() === start.getTime() && r.end.getTime() === end.getTime() ? r : { start, end }));
        }}
      />
    </div>
  );
}
