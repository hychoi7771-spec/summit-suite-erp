import { useMemo, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Archive, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { format } from 'date-fns';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { EmptyState } from '@/components/shared/EmptyState';
import { ARCHIVE_PAGE_SIZE, fetchArchivePage } from '@/lib/taskQueries';
import { groupRepeatedTasks } from '@/lib/taskBuckets';
import type { TaskCategory } from './types';

interface Props {
  profiles: any[];
  categories: TaskCategory[];
  /** 상단 검색창의 검색어(지연 적용된 값) — 제목·설명을 서버에서 찾는다 */
  search: string;
  assignee: string;
  onAssigneeChange: (v: string) => void;
  category: string;
  onCategoryChange: (v: string) => void;
  month: string;
  onMonthChange: (v: string) => void;
  onOpen: (task: any) => void;
}

export default function ArchiveTab({
  profiles, categories, search, assignee, onAssigneeChange, category, onCategoryChange, month, onMonthChange, onOpen,
}: Props) {
  // 필터가 바뀌면 같은 렌더에서 바로 첫 쪽으로 돌아간다(범위를 벗어난 쪽을 요청하지 않도록)
  const filterKey = [search, assignee, category, month].join('\u0001');
  const [pageState, setPageState] = useState({ key: filterKey, page: 0 });
  const page = pageState.key === filterKey ? pageState.page : 0;
  const setPage = (fn: (p: number) => number) => setPageState({ key: filterKey, page: fn(page) });
  const [grouped, setGrouped] = useState(false);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const params = { page, month, assignee, category, search };
  const query = useQuery({
    queryKey: ['tasks', 'archive', params],
    queryFn: () => fetchArchivePage(params),
    placeholderData: keepPreviousData,
  });

  const rows = query.data?.rows || [];
  const total = query.data?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / ARCHIVE_PAGE_SIZE));
  const first = total === 0 ? 0 : page * ARCHIVE_PAGE_SIZE + 1;
  const last = page * ARCHIVE_PAGE_SIZE + rows.length;

  const groups = useMemo(() => groupRepeatedTasks(rows), [rows]);
  const nameOf = (id: string | null) => {
    const p = profiles.find(x => x.id === id);
    return p ? `${p.name_kr}${p.deleted_at ? '(퇴사)' : ''}` : '미배정';
  };
  const doneDate = (t: any) => (t.updated_at ? format(new Date(t.updated_at), 'yyyy.MM.dd') : '');

  const Row = ({ task, indent = false }: { task: any; indent?: boolean }) => {
    const cat = categories.find(c => c.id === task.category_id);
    return (
      <Button variant="ghost"
        type="button"
        onClick={() => onOpen(task)}
        className={`flex h-auto min-h-11 w-full flex-col items-start justify-center gap-1 whitespace-normal px-3 py-2 text-left hover:bg-muted/40 md:flex-row md:items-center md:justify-start md:gap-3 ${indent ? 'pl-10' : ''}`}
      >
        <span className="min-w-0 w-full truncate text-left text-sm font-medium md:w-auto md:flex-1">{task.title}</span>
        <span className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground md:contents">
          <span className="max-w-24 truncate md:w-24">{nameOf(task.assignee_id)}</span>
          <span className="flex min-w-0 items-center gap-1.5 md:w-28">
            {cat ? (
              <>
                <span className="h-2 w-2 shrink-0 rounded-full bg-primary" />
                <span className="truncate">{cat.name}</span>
              </>
            ) : <span className="truncate">미분류</span>}
          </span>
          <span className="shrink-0 tabular-nums md:w-24 md:text-right">{doneDate(task)}</span>
        </span>
      </Button>
    );
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 md:grid-cols-[160px_180px_180px_1fr]">
        <div className="col-span-2 flex items-center gap-2 md:col-span-1">
          <Input
            type="month"
            aria-label="월 선택"
            value={month}
            onChange={e => onMonthChange(e.target.value)}
            className="h-11 min-w-0 flex-1 text-sm md:h-10"
          />
          {month && (
            <Button variant="ghost" className="h-11 shrink-0 px-3 text-xs md:hidden" onClick={() => onMonthChange('')}>전체 기간</Button>
          )}
        </div>
        <Select value={assignee} onValueChange={onAssigneeChange}>
          <SelectTrigger aria-label="담당자 필터" className="h-11 min-w-0 text-sm md:h-10"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">전체 담당자</SelectItem>
            {profiles.map(p => <SelectItem key={p.id} value={p.id}>{p.name_kr}{p.deleted_at ? '(퇴사)' : ''}</SelectItem>)}
            <SelectItem value="__unassigned__">미배정</SelectItem>
          </SelectContent>
        </Select>
        <Select value={category} onValueChange={onCategoryChange}>
          <SelectTrigger aria-label="카테고리 필터" className="h-11 min-w-0 text-sm md:h-10"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">전체 카테고리</SelectItem>
            {categories.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
            <SelectItem value="__none__">미분류</SelectItem>
          </SelectContent>
        </Select>
        <div className="col-span-2 flex min-h-11 items-center gap-2 md:col-span-1 md:justify-end">
          {month && (
            <Button variant="ghost" className="hidden h-10 px-3 text-xs md:inline-flex" onClick={() => onMonthChange('')}>전체 기간</Button>
          )}
          <Switch id="archive-group" checked={grouped} onCheckedChange={setGrouped} />
          <Label htmlFor="archive-group" className="flex min-h-11 items-center cursor-pointer select-none text-xs">같은 업무 묶기</Label>
        </div>
      </div>

      {query.data?.changed && (
        <div className="flex items-center justify-between gap-2 border-b py-2 text-xs text-muted-foreground">
          <span>완료 목록이 변경되었습니다. 새로고침하면 최신 페이지가 표시됩니다.</span>
          <Button variant="outline" className="h-11 shrink-0 md:h-9" onClick={() => query.refetch()}>새로고침</Button>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>
          {query.isLoading || query.isPlaceholderData ? '완료 업무를 불러오는 중' : (
            <>조건에 맞는 완료 업무 <span className="font-semibold text-foreground tabular-nums">{total.toLocaleString()}</span>건 · 최종 변경일 최신순</>
          )}
        </span>
        {grouped && <span>이 페이지에 불러온 {rows.length}건 안에서만 묶습니다.</span>}
      </div>

      {query.isError ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card p-4 text-sm">
          <span>완료 업무를 불러오지 못했습니다.</span>
          <Button variant="outline" className="h-11 md:h-9" onClick={() => query.refetch()}>다시 시도</Button>
        </div>
      ) : !query.isLoading && rows.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">조건에 맞는 완료 업무가 없습니다.</p>
      ) : (
        <div className={`divide-y overflow-hidden rounded-xl border bg-card ${query.isFetching ? 'opacity-70' : ''}`}>
          {!grouped && rows.map((t: any) => <Row key={t.id} task={t} />)}
          {grouped && groups.map(g => {
            if (g.items.length === 1) return <Row key={g.key} task={g.items[0]} />;
            const open = expanded.has(g.key);
            return (
              <div key={g.key}>
                <Button variant="ghost"
                  type="button"
                  aria-expanded={open}
                  onClick={() => setExpanded(prev => { const n = new Set(prev); if (n.has(g.key)) n.delete(g.key); else n.add(g.key); return n; })}
                  className="flex h-auto min-h-11 w-full items-center gap-2 whitespace-normal px-3 py-2 text-left hover:bg-muted/40"
                >
                  {open ? <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />}
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">{g.title}</span>
                  <span className="max-w-20 truncate text-xs text-muted-foreground">{nameOf(g.assignee_id)}</span>
                  <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs font-semibold tabular-nums">{g.items.length}건</span>
                </Button>
                {open && <div className="divide-y border-t bg-muted/20">{g.items.map(t => <Row key={t.id} task={t} indent />)}</div>}
              </div>
            );
          })}
        </div>
      )}

      {total > 0 && !query.isPlaceholderData && (
        <div className="flex items-center justify-between gap-2">
          <Button variant="outline" className="h-11 gap-1 px-3 md:h-9" disabled={page === 0 || query.isFetching} onClick={() => setPage(p => Math.max(0, p - 1))}>
            <ChevronLeft className="h-4 w-4" />이전
          </Button>
          <span className="min-w-0 text-center text-xs tabular-nums text-muted-foreground">
            {first.toLocaleString()}–{last.toLocaleString()} / {total.toLocaleString()}건 · {page + 1}/{pageCount}쪽
          </span>
          <Button variant="outline" className="h-11 gap-1 px-3 md:h-9" disabled={page + 1 >= pageCount || query.isFetching} onClick={() => setPage(p => p + 1)}>
            다음<ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  );
}
