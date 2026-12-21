import { useState } from 'react';
import { format, parseISO } from 'date-fns';
import { cn } from '@/lib/utils';
import { BroadcastProject } from '@/lib/broadcast';
import { BroadcastSchedule, coversDate, daysBetween, shiftDate, sortSchedules } from '@/lib/broadcastSchedule';
import { ScheduleChip, readDrag } from './ScheduleChip';

interface Props {
  projects: BroadcastProject[];
  schedules: BroadcastSchedule[];
  /** 달력에 그릴 날짜 (일요일 시작, 7의 배수) */
  days: string[];
  month: string;
  today: string;
  channels: string[];
  canManage: boolean;
  draggable: boolean;
  onEdit: (s: BroadcastSchedule) => void;
  onCreate: (defaults: { start_date: string }) => void;
  onMove: (id: string, newStart: string) => void;
}

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

export function ScheduleMonthCalendar({ projects, schedules, days, month, today, channels, canManage, draggable, onEdit, onCreate, onMove }: Props) {
  const [over, setOver] = useState<string | null>(null);
  const sorted = sortSchedules(schedules);
  const projectById = new Map(projects.map((p) => [p.id, p]));

  const drop = (e: React.DragEvent, day: string) => {
    e.preventDefault();
    setOver(null);
    const drag = readDrag(e);
    const s = drag && schedules.find((x) => x.id === drag.id);
    if (!drag || !s?.start_date) return;
    onMove(s.id, shiftDate(s.start_date, daysBetween(drag.day, day)));
  };

  return (
    <div className="rounded-xl border border-border/70 bg-card overflow-x-auto" role="region" aria-label="월 캘린더" tabIndex={0}>
      <div className="grid grid-cols-7 min-w-[44rem]">
        {WEEKDAYS.map((w) => (
          <div key={w} className="px-2 py-1.5 text-center text-xs font-semibold bg-muted/50 border-b border-border/70">{w}</div>
        ))}
        {days.map((day, i) => {
          const d = parseISO(day);
          const inMonth = day.slice(0, 7) === month;
          const items = sorted.filter((s) => coversDate(s, day));
          return (
            <div
              key={day}
              data-day={day}
              onDragOver={(e) => { if (draggable) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; if (over !== day) setOver(day); } }}
              onDragLeave={() => setOver((o) => (o === day ? null : o))}
              onDrop={(e) => drop(e, day)}
              className={cn(
                'flex flex-col gap-1 p-1.5 min-h-[6.5rem] border-b border-border/60',
                i % 7 !== 0 && 'border-l',
                !inMonth && 'bg-muted/30',
                day === today && 'bg-primary/5 ring-2 ring-inset ring-primary',
                over === day && 'bg-primary/15',
              )}
            >
              <span className={cn('text-xs tabular-nums', inMonth ? 'font-semibold' : 'text-muted-foreground', day === today && 'text-primary font-bold')}>
                {d.getDate() === 1 ? format(d, 'M/d') : d.getDate()}{day === today ? ' 오늘' : ''}
              </span>
              {items.map((s) => (
                <ScheduleChip
                  key={s.id}
                  schedule={s}
                  project={projectById.get(s.project_id)}
                  channels={channels}
                  day={day}
                  showChannel
                  draggable={draggable}
                  onClick={() => onEdit(s)}
                />
              ))}
              {canManage && (
                <button
                  type="button"
                  aria-label={`${format(d, 'M월 d일')} 일정 추가`}
                  onClick={() => onCreate({ start_date: day })}
                  className="flex-1 min-h-[1.25rem] rounded-md text-xs text-muted-foreground opacity-0 hover:opacity-100 hover:bg-muted focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  추가
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
