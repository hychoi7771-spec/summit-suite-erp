import { Fragment, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { ko } from 'date-fns/locale';
import { Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { BroadcastProject } from '@/lib/broadcast';
import {
  BroadcastSchedule, TimelineChannelGroup, channelTone, coversDate, daysBetween, shiftDate, sortSchedules,
} from '@/lib/broadcastSchedule';
import { ScheduleChip, readDrag } from './ScheduleChip';
import { HiddenTag } from '../HiddenTag';
import { VisibilityButton } from '../VisibilityButton';
import { CopyChannelButton } from '../CopyChannelButton';

interface Props {
  /** 홈쇼핑사별 묶음. 순서는 이미 정해져 온다 */
  groups: TimelineChannelGroup<BroadcastProject>[];
  schedules: BroadcastSchedule[];
  days: string[];
  today: string;
  channels: string[];
  compact: boolean;
  /** 좁은 화면에서는 홈쇼핑사를 묶음 제목 줄로 올리고 상품 칸을 줄인다 */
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
  groups, schedules, days, today, channels, compact, narrow, canManage, draggable, onEdit, onCreate, onMove, onOpenProject, onToggleVisibility, onCopy,
}: Props) {
  const [over, setOver] = useState<string | null>(null);
  // 좁은 화면에서는 날짜 칸을 줄여 한 화면에 사흘이 들어오게 한다
  const columnWidth = compact ? '2.75rem' : narrow ? '4.375rem' : '6.5rem';
  const channelWidth = '9rem';
  // 상품명과 버튼이 잘리지 않게 넉넉히 잡는다
  const productWidth = narrow ? '9rem' : '13.5rem';
  const fixedWidth = narrow ? productWidth : `calc(${channelWidth} + ${productWidth})`;
  const productLeft = narrow ? 0 : channelWidth;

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
          gridTemplateColumns: `${narrow ? '' : `${channelWidth} `}${productWidth} repeat(${days.length}, minmax(${columnWidth}, 1fr))`,
          minWidth: `calc(${fixedWidth} + ${days.length} * ${columnWidth})`,
        }}
      >
        {!narrow && (
          <div className="sticky left-0 z-20 bg-muted px-3 py-2 text-xs font-semibold border-b border-border/70">홈쇼핑사</div>
        )}
        <div className="sticky z-20 bg-muted px-3 py-2 text-xs font-semibold border-b border-border/70" style={{ left: productLeft }}>
          {narrow ? '홈쇼핑사 / 상품' : '상품'}
        </div>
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

        {groups.map((group, groupIndex) => {
          const tone = channelTone(group.channel, channels);
          // 묶음 사이 구분선
          const divider = groupIndex > 0 && 'border-t-2 border-t-foreground/25';
          const channelName = (
            <>
              <span className={cn('h-3 w-3 rounded-full shrink-0', tone.dot)} aria-hidden />
              <span className={cn('font-bold break-words min-w-0', tone.text)}>{group.channel}</span>
            </>
          );
          return (
            <Fragment key={group.channel}>
              {narrow ? (
                <div className={cn('bg-muted/70 border-b border-border/70', divider)} style={{ gridColumn: '1 / -1' }}>
                  <h3 className="sticky left-0 w-fit max-w-[calc(100vw-3rem)] px-3 py-1.5 flex items-center gap-1.5 text-sm">
                    {channelName}
                    <span className="text-xs font-medium text-muted-foreground whitespace-nowrap">{group.projects.length}건</span>
                  </h3>
                </div>
              ) : (
                <div
                  className={cn('sticky left-0 z-10 bg-card px-3 py-2.5 border-b border-r border-border/60', divider)}
                  style={{ gridColumn: 1, gridRow: `span ${group.projects.length}` }}
                >
                  <h3 className="flex items-start gap-1.5 text-base leading-snug [&>span:first-child]:mt-1.5">{channelName}</h3>
                  <p className="mt-1 text-xs text-muted-foreground">{group.projects.length}건</p>
                </div>
              )}
              {group.projects.map((p, index) => {
                const rows = sortSchedules(schedules.filter((s) => s.project_id === p.id));
                const top = index === 0 && !narrow && divider;
                return (
                  <Fragment key={p.id}>
                    <div
                      className={cn('sticky z-10 bg-card px-3 py-2 border-b border-border/60 space-y-1.5 min-w-0', top)}
                      style={{ left: productLeft, gridColumn: narrow ? 1 : 2 }}
                    >
                      <button
                        type="button"
                        onClick={() => onOpenProject(p.id)}
                        aria-label={`${p.id} ${p.product} ${p.channel} 상세 보기`}
                        className="text-left w-full rounded-md hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring -mx-1 px-1"
                      >
                        <span className={cn('block text-sm font-semibold leading-snug break-words', !p.is_visible && 'opacity-60')}>{p.product}</span>
                        <span className="block mt-0.5 text-xs text-muted-foreground break-words">{p.id}{p.broadcast_type ? ` · ${p.broadcast_type}` : ''}</span>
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
                            top,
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
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}
