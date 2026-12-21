import { cn } from '@/lib/utils';
import { BroadcastProject } from '@/lib/broadcast';
import {
  BroadcastSchedule, KIND_SHORT, channelShort, channelTone, formatScheduleTime,
} from '@/lib/broadcastSchedule';

interface Props {
  schedule: BroadcastSchedule;
  project: BroadcastProject | undefined;
  channels: string[];
  /** 칩이 놓인 날짜. 끌기 시작한 날짜 기준으로 이동 일수를 계산한다 */
  day: string;
  compact?: boolean;
  showChannel?: boolean;
  draggable: boolean;
  onClick: () => void;
}

export const DRAG_TYPE = 'application/x-broadcast-schedule';

export function ScheduleChip({ schedule: s, project, channels, day, compact, showChannel, draggable, onClick }: Props) {
  const tone = channelTone(project?.channel ?? '', channels);
  const time = formatScheduleTime(s.start_time);
  const done = s.status === '완료';
  const hidden = project?.is_visible === false;
  const label = `${project?.channel ?? ''} · ${project?.product ?? ''} · ${s.title} ${day}${time ? ` ${time}` : ''} · ${project?.id ?? ''}${done ? ' · 완료' : ''}${s.date_status === '확인 필요' ? ' · 날짜 확인 필요' : ''}${hidden ? ' · 숨김' : ''}`;
  return (
    <button
      type="button"
      draggable={draggable}
      onDragStart={(e) => {
        const payload = JSON.stringify({ id: s.id, day });
        e.dataTransfer.setData(DRAG_TYPE, payload);
        e.dataTransfer.setData('text/plain', payload);
        e.dataTransfer.effectAllowed = 'move';
      }}
      onClick={(e) => { e.stopPropagation(); onClick(); }}
      aria-label={label}
      title={label}
      className={cn(
        'w-full text-left rounded-md border border-border/70 border-l-4 bg-card px-1.5 py-1 text-xs leading-tight',
        'hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        tone.border,
        draggable && 'cursor-grab active:cursor-grabbing',
        (done || hidden) && 'opacity-60',
        s.date_status === '확인 필요' && 'border-dashed',
      )}
    >
      {showChannel && <span className={cn('font-bold mr-1', tone.text)}>{channelShort(project?.channel ?? '')}</span>}
      {compact ? (
        <span className={cn('font-semibold', done && 'line-through')}>{KIND_SHORT[s.kind] ?? s.kind}</span>
      ) : (
        <>
          <span className={cn('font-semibold break-words', done && 'line-through')}>{s.title}</span>
          {time && <span className="text-muted-foreground ml-1 tabular-nums">{time}</span>}
          {s.date_status === '확인 필요' && <span className="block text-[10px] text-muted-foreground">날짜 확인 필요</span>}
          {hidden && <span className="block text-[10px] font-semibold text-muted-foreground">숨김</span>}
        </>
      )}
    </button>
  );
}

export function readDrag(e: React.DragEvent): { id: string; day: string } | null {
  try {
    const raw = e.dataTransfer.getData(DRAG_TYPE) || e.dataTransfer.getData('text/plain');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed.id === 'string' && typeof parsed.day === 'string' ? parsed : null;
  } catch {
    return null;
  }
}
