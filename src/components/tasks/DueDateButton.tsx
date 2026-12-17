import { useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { getDaysLeft, isOngoingTask } from '@/lib/taskBuckets';

/** 마감일 표시 문구와 기한 초과 여부 */
export function dueLabel(task: any): { text: string; overdue: boolean } {
  if (isOngoingTask(task)) return { text: '상시', overdue: false };
  const days = getDaysLeft(task.due_date);
  if (days === null) return { text: '마감일 없음', overdue: false };
  const date = format(parseISO(task.due_date), 'M/d');
  if (task.status === 'done') return { text: date, overdue: false };
  if (days < 0) return { text: `${date} · ${Math.abs(days)}일 초과`, overdue: true };
  if (days === 0) return { text: `${date} · 오늘`, overdue: false };
  return { text: `${date} · D-${days}`, overdue: false };
}

interface Props {
  task: any;
  canEdit: boolean;
  onChange: (date: string) => Promise<unknown> | void;
  /** 지정하면 마감일 대신 이 문구를 버튼에 쓴다 */
  triggerLabel?: string;
  className?: string;
}

/** 줄에서 바로 마감일을 바꾸는 버튼. 권한이 없으면 글자로만 보여준다. */
export default function DueDateButton({ task, canEdit, onChange, triggerLabel, className }: Props) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState('');
  const { text, overdue } = dueLabel(task);

  if (!canEdit) {
    return (
      <span className={cn('inline-flex items-center gap-1.5 text-xs', overdue ? 'font-medium text-destructive' : 'text-muted-foreground', className)}>
        <CalendarDays className="h-3.5 w-3.5 shrink-0" />{text}
      </span>
    );
  }

  return (
    <Popover open={open} onOpenChange={o => { setOpen(o); if (o) setValue(task.due_date || ''); }}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label={`${task.title} 마감일 변경`}
          className={cn('h-11 justify-start gap-1.5 px-3 text-xs font-normal md:h-8', overdue && !triggerLabel && 'border-destructive/40 font-medium text-destructive', className)}
        >
          <CalendarDays className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{triggerLabel || text}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 space-y-3 p-3">
        <p className="text-xs font-medium">마감일 변경</p>
        <Input type="date" aria-label="새 마감일" value={value} onChange={e => setValue(e.target.value)} className="h-11" />
        <Button
          type="button"
          className="h-11 w-full"
          disabled={!value || value === task.due_date}
          onClick={async () => { setOpen(false); await onChange(value); }}
        >
          적용
        </Button>
      </PopoverContent>
    </Popover>
  );
}
