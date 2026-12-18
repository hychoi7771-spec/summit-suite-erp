import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { TodayBucket } from '@/lib/taskBuckets';

type SummaryKey = Extract<TodayBucket, 'overdue' | 'today' | 'week' | 'stale'>;

const ITEMS: { key: SummaryKey; label: string }[] = [
  { key: 'overdue', label: '기한 초과' },
  { key: 'today', label: '오늘 마감' },
  { key: 'week', label: '이번 주 마감' },
  { key: 'stale', label: '정체' },
];

interface Props {
  counts: Record<SummaryKey, number>;
  scopeLabel: string;
  onSelect: (bucket: SummaryKey) => void;
}

/** 한 줄 요약. 누르면 오늘 탭의 해당 묶음으로 이동한다. */
export default function TaskSummaryBar({ counts, scopeLabel, onSelect }: Props) {
  return (
    <div className="rounded-xl border bg-card" aria-label={`${scopeLabel} 요약`}>
      <div className="grid grid-cols-2 sm:grid-cols-4">
        {ITEMS.map((item, i) => {
          const n = counts[item.key];
          return (
            <Button variant="ghost"
              key={item.key}
              type="button"
              onClick={() => onSelect(item.key)}
              className={cn(
                'flex h-auto min-h-11 items-center justify-between gap-2 px-4 py-2 text-left transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                i % 2 === 1 && 'border-l',
                i >= 2 && 'border-t sm:border-t-0',
                i === 2 && 'sm:border-l',
              )}
            >
              <span className="text-sm text-muted-foreground">{item.label}</span>
              <span className={cn('text-base font-bold tabular-nums', item.key === 'overdue' && n > 0 ? 'text-destructive' : 'text-foreground')}>
                {n}
              </span>
            </Button>
          );
        })}
      </div>
    </div>
  );
}
