import { Fragment, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { ko } from 'date-fns/locale';
import { Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { BroadcastProject } from '@/lib/broadcast';
import {
  BroadcastSchedule, channelShort, channelTone, coversDate, daysBetween, shiftDate, sortSchedules,
} from '@/lib/broadcastSchedule';
import { ScheduleChip, readDrag } from './ScheduleChip';
import { HiddenTag } from '../HiddenTag';
import { VisibilityButton } from '../VisibilityButton';
import { CopyChannelButton } from '../CopyChannelButton';

interface Props {
  projects: BroadcastProject[];
  schedules: BroadcastSchedule[];
  days: string[];
  today: string;
  channels: string[];
  compact: boolean;
  /** 좁은 화면에서는 방송 이름 칸을 줄인다 */
  narrow?: boolean;
  canManage: boolean;
  draggable: boolean;
  onEdit: (s: BroadcastSchedule) => void;
  onCreate: (defaults: { project_id: string; start_date: string }) => void;
  onMove: (id: string, newStart: string) => void;
  onOpenProject: (id: string) => void;
  /** 관리자만: 방송 행의 숨기기 / 다시 보이기 */
  onToggleVisibility?: (project: BroadcastProject) => void;
  /** 관리자만: 이 건을 복사해 다른 채널 건으로 추가 */
  onCopy?: (project: BroadcastProject) => void;
}

export function ScheduleTimeline({
  projects, schedules, days, today, channels, compact, narrow, canManage, draggable, onEdit, onCreate, onMove, onOpenProject, onToggleVisibility, onCopy,
}: Props) {
  const [over, setOver] = useState<string | null>(null);
  const columnWidth = compact ? '2.75rem' : '6.5rem';
  // 상품명이 잘리지 않게 넉넉히 잡는다
  const labelWidth = narrow ? '9.5rem' : '16rem';

  const drop = (e: React.DragEvent, day: string) => {
    e.preventDefault();
    setOver(null);
    const drag = readDrag(e);
    const s = drag && schedules.find((x) => x.id === drag.id);
    if (!drag || !s?.start_date) return;
    onMove(s.id, shiftDate(s.start_date, daysBetween(drag.day, day)));
  };

  return (
    <div className="rounded-xl border border-border/70 bg-card overflow-x-auto" role="region" aria-label="방송별 타임라인" tabIndex={0}>
      <div
        className="grid text-sm w-full"
        style={{
          gridTemplateColumns: `${labelWidth} repeat(${days.length}, minmax(${columnWidth}, 1fr))`,
          minWidth: `calc(${labelWidth} + ${days.length} * ${columnWidth})`,
        }}
      >
        <div className="sticky left-0 z-20 bg-muted px-3 py-2 text-xs font-semibold border-b border-border/70">방송</div>
        {days.map((day) => {
          const d = parseISO(day);
          const isToday = day === today;
          const weekend = d.getDay() === 0 || d.getDay() === 6;
          return (
            <div
              key={day}
              className={cn(
                'px-1 py-1.5 text-center text-xs border-b border-l border-border/70 bg-muted/50',
                weekend && 'text-muted-foreground',
                isToday && 'border-l-2 border-l-primary bg-primary/10 font-bold text-primary',
              )}
            >
              <span className="block tabular-nums">{compact ? format(d, 'd') : format(d, 'M/d')}</span>
              <span className="block text-[10px]">{isToday ? '오늘' : format(d, 'EEE', { locale: ko })}</span>
            </div>
          );
        })}

        {projects.map((p) => {
          const tone = channelTone(p.channel, channels);
          const rows = sortSchedules(schedules.filter((s) => s.project_id === p.id));
          return (
            <Fragment key={p.id}>
              <div className="sticky left-0 z-10 bg-card px-3 py-2 border-b border-border/60 space-y-1.5">
                <button
                  type="button"
                  onClick={() => onOpenProject(p.id)}
                  aria-label={`${p.id} ${p.product} ${p.channel} 상세 보기`}
                  className="text-left w-full rounded-md hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring -mx-1 px-1"
                >
                  <span className={cn('block text-sm font-semibold leading-snug break-words', !p.is_visible && 'opacity-60')}>{p.product}</span>
                  <span className="flex items-center gap-1.5 mt-0.5 text-xs">
                    <span className={cn('h-2.5 w-2.5 rounded-full shrink-0', tone.dot)} aria-hidden />
                    <span className={cn('font-bold whitespace-nowrap', tone.text)}>{channelShort(p.channel)}</span>
                    <span className="text-muted-foreground truncate">{p.id}{p.broadcast_type ? ` · ${p.broadcast_type}` : ''}</span>
                  </span>
                </button>
                {canManage && (onToggleVisibility || onCopy) && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {!p.is_visible && <HiddenTag />}
                    {onToggleVisibility && (
                      <VisibilityButton
                        visible={p.is_visible}
                        label={`${p.id} ${p.product} ${p.channel}`}
                        onClick={() => onToggleVisibility(p)}
                      />
                    )}
                    {onCopy && <CopyChannelButton label={`${p.id} ${p.product} ${p.channel}`} onClick={() => onCopy(p)} />}
                  </div>
                )}
              </div>
              {days.map((day) => {
                const key = `${p.id}|${day}`;
                const items = rows.filter((s) => coversDate(s, day));
                return (
                  <div
                    key={day}
                    data-day={day}
                    data-project={p.id}
                    onDragOver={(e) => { if (draggable) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; if (over !== key) setOver(key); } }}
                    onDragLeave={() => setOver((o) => (o === key ? null : o))}
                    onDrop={(e) => drop(e, day)}
                    className={cn(
                      'group relative flex flex-col gap-1 p-1 min-w-0 min-h-[3.25rem] border-b border-l border-border/60',
                      !p.is_visible && 'bg-muted/40',
                      day === today && 'border-l-2 border-l-primary bg-primary/5',
                      over === key && 'bg-primary/15',
                    )}
                  >
                    {items.map((s) => (
                      <ScheduleChip
                        key={s.id}
                        schedule={s}
                        project={p}
                        channels={channels}
                        day={day}
                        compact={compact}
                        draggable={draggable}
                        onClick={() => onEdit(s)}
                      />
                    ))}
                    {canManage && (
                      <button
                        type="button"
                        aria-label={`${p.id} ${format(parseISO(day), 'M월 d일')} 일정 추가`}
                        onClick={() => onCreate({ project_id: p.id, start_date: day })}
                        className="flex-1 min-h-[1.25rem] rounded-md flex items-center justify-center text-muted-foreground opacity-0 hover:opacity-100 hover:bg-muted focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden />
                      </button>
                    )}
                  </div>
                );
              })}
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}
