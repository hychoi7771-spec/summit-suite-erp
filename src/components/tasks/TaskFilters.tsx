import { useState } from 'react';
import { Search, SlidersHorizontal, X, Settings2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { localDateISO } from '@/lib/taskBuckets';
import type { useTaskFilters } from '@/hooks/useTaskFilters';
import type { TaskCategory } from './types';

interface Props {
  filters: ReturnType<typeof useTaskFilters>;
  /** 미완료 업무(전부 불러온 범위) — 칩 옆 건수 계산용 */
  activeTasks: any[];
  categories: TaskCategory[];
  profiles: any[];
  isAdmin: boolean;
  onManageCategories: () => void;
  /** false면 검색창만 보여준다(완료 보관함은 자체 필터 사용) */
  showPanel?: boolean;
  searchPlaceholder?: string;
}

const chipClass = (active: boolean) => cn(
  'inline-flex shrink-0 min-h-11 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors md:min-h-8',
  active ? 'border-primary bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground' : 'border-border bg-card text-muted-foreground hover:border-primary/50',
);

export default function TaskFilters({
  filters, activeTasks, categories, profiles, isAdmin, onManageCategories,
  showPanel = true, searchPlaceholder = '제목·설명·태그·프로젝트 검색',
}: Props) {
  const [open, setOpen] = useState(false);
  const f = filters;

  const countCat = (id: string | null) => activeTasks.filter(t => (id === null ? !t.category_id : t.category_id === id)).length;
  const assigneeIds = [...new Set(activeTasks.map(t => t.assignee_id).filter(Boolean))]
    .filter(id => !profiles.find(p => p.id === id)?.deleted_at) as string[];
  const unassigned = activeTasks.filter(t => !t.assignee_id).length;

  const preset = (days: number) => {
    const end = new Date();
    end.setDate(end.getDate() + days);
    f.setDateRange(localDateISO(), localDateISO(end));
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={f.search}
            onChange={e => f.setSearch(e.target.value)}
            placeholder={searchPlaceholder}
            aria-label="업무 검색"
            className="h-11 pl-9 pr-11 text-sm md:h-10"
          />
          {f.search && (
            <Button variant="ghost"
              type="button"
              onClick={() => f.setSearch('')}
              className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center rounded-md text-muted-foreground hover:text-foreground md:h-10"
              aria-label="검색 지우기"
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
        {showPanel && (
          <Button
            type="button"
            variant="outline"
            onClick={() => setOpen(o => !o)}
            aria-expanded={open}
            className="h-11 shrink-0 gap-2 md:h-10"
          >
            <SlidersHorizontal className="h-4 w-4" />
            필터
            {f.chips.length > 0 && (
              <span className="rounded-full bg-primary px-1.5 text-[11px] font-bold leading-5 text-primary-foreground">{f.chips.length}</span>
            )}
          </Button>
        )}
      </div>

      {showPanel && f.chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {f.chips.map(chip => (
            <Button variant="ghost"
              key={chip.key}
              type="button"
              onClick={chip.onRemove}
              className={cn(
                'inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-semibold md:min-h-10',
                chip.key === 'category'
                  ? 'border-primary bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground'
                  : 'border-primary/40 bg-primary/10 text-foreground',
              )}
              aria-label={`${chip.label} 필터 해제`}
            >
              {chip.label}
              <X className="h-3.5 w-3.5 opacity-70" />
            </Button>
          ))}
          <Button variant="ghost" type="button" onClick={f.clearAll} className="min-h-11 px-2 text-xs text-muted-foreground underline-offset-4 hover:underline md:min-h-8">
            모두 해제
          </Button>
        </div>
      )}

      {showPanel && open && (
        <div className="space-y-4 border-y bg-background py-4">
          <section className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-muted-foreground">카테고리</h3>
              {isAdmin && (
                <Button variant="ghost" size="sm" className="h-8 gap-1 px-2 text-xs" onClick={onManageCategories}>
                  <Settings2 className="h-3.5 w-3.5" />카테고리 관리
                </Button>
              )}
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1">
              <Button variant="ghost" type="button" aria-pressed={f.category === 'all'} className={chipClass(f.category === 'all')} onClick={() => f.setCategory('all')}>전체</Button>
              {categories.map(cat => (
                <Button variant="ghost"
                  key={cat.id}
                  type="button"
                  aria-pressed={f.category === cat.id}
                  className={chipClass(f.category === cat.id)}
                  onClick={() => f.setCategory(f.category === cat.id ? 'all' : cat.id)}
                >
                  <span className="h-2 w-2 shrink-0 rounded-full bg-current" />
                  {cat.name}

                </Button>
              ))}
              {countCat(null) > 0 && (
                <Button variant="ghost" type="button" aria-pressed={f.category === '__none__'} className={chipClass(f.category === '__none__')} onClick={() => f.setCategory(f.category === '__none__' ? 'all' : '__none__')}>
                  미분류
                </Button>
              )}
            </div>

          </section>

          <section className="space-y-2">
            <h3 className="text-xs font-semibold text-muted-foreground">담당자</h3>
            <div className="flex flex-wrap gap-2">
              <Button variant="ghost" type="button" className={chipClass(f.assignee === 'all')} onClick={() => f.setAssignee('all')}>전체 담당자</Button>
              {assigneeIds.map(id => (
                <Button variant="ghost" key={id} type="button" className={chipClass(f.assignee === id)} onClick={() => f.setAssignee(f.assignee === id ? 'all' : id)}>
                  {profiles.find(p => p.id === id)?.name_kr || '이름 없음'}
                </Button>
              ))}
              {unassigned > 0 && (
                <Button variant="ghost" type="button" className={chipClass(f.assignee === '__unassigned__')} onClick={() => f.setAssignee(f.assignee === '__unassigned__' ? 'all' : '__unassigned__')}>
                  미배정
                </Button>
              )}
            </div>
          </section>

          <section className="space-y-2">
            <h3 className="text-xs font-semibold text-muted-foreground">기간</h3>
            <div className="flex flex-wrap items-center gap-2">
              <Select value={f.dateField} onValueChange={v => f.setDateField(v as any)}>
                <SelectTrigger className="h-11 w-[132px] text-xs md:h-9"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="due_date">마감일 기준</SelectItem>
                  <SelectItem value="start_date">시작일 기준</SelectItem>
                </SelectContent>
              </Select>
              <Input type="date" aria-label="기간 시작" value={f.dateFrom} onChange={e => f.setDateRange(e.target.value, f.dateTo)} className="h-11 w-[148px] text-xs md:h-9" />
              <span className="text-xs text-muted-foreground">~</span>
              <Input type="date" aria-label="기간 종료" value={f.dateTo} onChange={e => f.setDateRange(f.dateFrom, e.target.value)} className="h-11 w-[148px] text-xs md:h-9" />
              {[{ label: '오늘', days: 0 }, { label: '7일', days: 7 }, { label: '30일', days: 30 }].map(p => (
                <Button key={p.label} variant="outline" size="sm" className="h-11 px-3 text-xs md:h-9" onClick={() => preset(p.days)}>{p.label}</Button>
              ))}
              {(f.dateFrom || f.dateTo) && (
                <Button variant="ghost" size="sm" className="h-11 px-3 text-xs md:h-9" onClick={() => f.setDateRange('', '')}>초기화</Button>
              )}
            </div>
          </section>

          <section className="space-y-2">
            <h3 className="text-xs font-semibold text-muted-foreground">보기</h3>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1 sm:flex sm:flex-wrap">
              {([
                ['myOnly', '내 업무만'],
                ['overdueOnly', '기한 초과만'],
                ['hideDone', '완료 숨기기'],
                ['compact', '카드 간단히'],
              ] as const).map(([key, label]) => (
                <div key={key} className="flex min-h-11 items-center gap-2">
                  <Switch id={`tf-${key}`} checked={f.toggles[key]} onCheckedChange={v => f.setToggle(key, v)} />
                  <Label htmlFor={`tf-${key}`} className="cursor-pointer select-none text-xs">{label}</Label>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
