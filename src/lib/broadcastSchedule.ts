import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns';

export const SCHEDULE_KINDS = ['QA', '자료준비', '심의', '녹화', '방송', '기타'] as const;
export const SCHEDULE_STATUSES = ['예정', '완료'] as const;
export const SCHEDULE_DATE_STATUSES = ['확정', '확인 필요'] as const;

export interface BroadcastSchedule {
  id: string;
  project_id: string;
  title: string;
  kind: string;
  start_date: string | null;
  end_date: string | null;
  start_time: string | null;
  assignee_id: string | null;
  status: string;
  date_status: string;
  note: string | null;
  auto_generated: boolean;
  recording_offset_days: number | null;
}

export const SCHEDULE_COLUMNS =
  'id, project_id, title, kind, start_date, end_date, start_time, assignee_id, status, date_status, note, auto_generated, recording_offset_days';

export const SCHEDULE_NOTE_HINT = '일정 메모는 전 직원이 봅니다. 수수료·매입가·정액 같은 조건 정보는 적지 마세요.';

export const toDateString = (d: Date) => format(d, 'yyyy-MM-dd');
export const shiftDate = (date: string, days: number) => toDateString(addDays(parseISO(date), days));
export const daysBetween = (from: string, to: string) => differenceInCalendarDays(parseISO(to), parseISO(from));

/** 오늘 기준 D-day 표기. 지난 일정은 D+n */
export function ddayLabel(date: string, today: string) {
  const diff = daysBetween(today, date);
  if (diff === 0) return 'D-day';
  return diff > 0 ? `D-${diff}` : `D+${-diff}`;
}

export const formatScheduleTime = (time: string | null) => (time ? time.slice(0, 5) : '');

const byDateTime = (a: BroadcastSchedule, b: BroadcastSchedule) =>
  (a.start_date ?? '').localeCompare(b.start_date ?? '') || (a.start_time ?? '').localeCompare(b.start_time ?? '') || a.title.localeCompare(b.title);

/** 다가오는 마감: 지난 미완료 + 오늘부터 7일 이내 예정 일정, 날짜순 */
export function upcomingSchedules(schedules: BroadcastSchedule[], today: string) {
  const limit = shiftDate(today, 7);
  return schedules
    .filter((s) => s.status !== '완료' && s.start_date && s.start_date <= limit)
    .sort(byDateTime);
}

export const undatedSchedules = (schedules: BroadcastSchedule[]) => schedules.filter((s) => !s.start_date);
export const sortSchedules = (schedules: BroadcastSchedule[]) => [...schedules].sort(byDateTime);

/** 일정이 해당 날짜에 걸쳐 있는지 (종료일 포함) */
export const coversDate = (s: BroadcastSchedule, date: string) =>
  !!s.start_date && s.start_date <= date && date <= (s.end_date ?? s.start_date);

export interface PrepPlanItem {
  title: string;
  kind: string;
  /** 녹화일 기준 일수. null = 날짜 미정 */
  offset: number | null;
  start_date: string | null;
}

export const NS_PREP_TEMPLATE: Omit<PrepPlanItem, 'start_date'>[] = [
  { title: '방송자료 준비', kind: '자료준비', offset: null },
  { title: '심의 요청', kind: '심의', offset: -5 },
  { title: '영상·판넬 심의 완료', kind: '심의', offset: -2 },
  { title: '녹화', kind: '녹화', offset: 0 },
];

/** 녹화일 기준 NS홈쇼핑 준비 일정 기본 목록 */
export function buildPrepPlan(recordingDate: string | null): PrepPlanItem[] {
  return NS_PREP_TEMPLATE.map((t) => ({
    ...t,
    start_date: t.offset == null || !recordingDate ? null : shiftDate(recordingDate, t.offset),
  }));
}

/** 이미 같은 일정이 있으면 다시 만들지 않는다. 녹화는 종류가 녹화인 일정이 하나라도 있으면 중복으로 본다. */
export function isDuplicatePrepItem(item: Pick<PrepPlanItem, 'title' | 'kind' | 'offset'>, existing: BroadcastSchedule[]) {
  const title = item.title.trim();
  return existing.some((s) =>
    s.title.trim() === title
    || (item.kind === '녹화' && s.kind === '녹화')
    // 이름을 고쳐 등록한 자동 일정도 같은 항목으로 본다
    || (s.auto_generated && s.kind === item.kind && s.recording_offset_days === item.offset));
}

/**
 * 녹화일이 바뀔 때 함께 옮길 자동 일정.
 * 직접 날짜를 고친 일정(녹화일 기준 날짜와 어긋난 일정)과 완료된 일정은 제외한다.
 */
export function recordingShiftCandidates(
  schedules: BroadcastSchedule[], recordingId: string, projectId: string, oldDate: string, newDate: string,
) {
  if (oldDate === newDate) return [];
  return schedules
    .filter((s) =>
      s.id !== recordingId && s.project_id === projectId && s.auto_generated && s.kind !== '녹화'
      && s.recording_offset_days != null && s.status !== '완료'
      && s.start_date === shiftDate(oldDate, s.recording_offset_days))
    .map((s) => {
      const start = shiftDate(newDate, s.recording_offset_days!);
      const end = s.end_date && s.start_date ? shiftDate(start, daysBetween(s.start_date, s.end_date)) : null;
      return { schedule: s, start_date: start, end_date: end };
    });
}

/** 일정을 새 시작일로 옮길 때 종료일도 같은 간격으로 옮긴다 */
export function moveScheduleDates(s: Pick<BroadcastSchedule, 'start_date' | 'end_date'>, newStart: string) {
  const end = s.start_date && s.end_date ? shiftDate(newStart, daysBetween(s.start_date, s.end_date)) : null;
  return { start_date: newStart, end_date: end };
}

export function validateScheduleInput(v: { title: string; start_date: string; end_date: string; start_time: string; project_id: string }) {
  if (!v.project_id) return '방송 건을 선택해 주세요.';
  if (!v.title.trim()) return '일정명을 입력해 주세요.';
  if (v.end_date && !v.start_date) return '종료일을 넣으려면 시작일이 필요합니다.';
  if (v.end_date && v.end_date < v.start_date) return '종료일은 시작일보다 빠를 수 없습니다.';
  if (v.start_time && !v.start_date) return '시간을 넣으려면 날짜가 필요합니다.';
  return '';
}

const CHANNEL_TONES = [
  { dot: 'bg-sky-500', border: 'border-l-sky-500', text: 'text-sky-700' },
  { dot: 'bg-emerald-500', border: 'border-l-emerald-500', text: 'text-emerald-700' },
  { dot: 'bg-amber-500', border: 'border-l-amber-500', text: 'text-amber-700' },
  { dot: 'bg-rose-500', border: 'border-l-rose-500', text: 'text-rose-700' },
  { dot: 'bg-violet-500', border: 'border-l-violet-500', text: 'text-violet-700' },
  { dot: 'bg-teal-500', border: 'border-l-teal-500', text: 'text-teal-700' },
  { dot: 'bg-orange-500', border: 'border-l-orange-500', text: 'text-orange-700' },
  { dot: 'bg-indigo-500', border: 'border-l-indigo-500', text: 'text-indigo-700' },
  { dot: 'bg-pink-500', border: 'border-l-pink-500', text: 'text-pink-700' },
  { dot: 'bg-slate-500', border: 'border-l-slate-500', text: 'text-slate-700' },
];

/** 채널은 색과 글자(약칭) 둘 다로 구분한다 */
export function channelTone(channel: string, channels: string[]) {
  const index = Math.max(0, channels.indexOf(channel));
  return CHANNEL_TONES[index % CHANNEL_TONES.length];
}
export const channelShort = (channel: string) => {
  const short = channel.replace(/홈쇼핑|TV쇼핑|쇼핑/g, '').trim() || channel;
  return short.length > 5 ? short.slice(0, 5) : short;
};

export const KIND_SHORT: Record<string, string> = { QA: 'QA', 자료준비: '자료', 심의: '심의', 녹화: '녹화', 방송: '방송', 기타: '기타' };

const byName = (a: string, b: string) => a.localeCompare(b, 'ko');
/** 날짜가 있는 쪽이 먼저, 둘 다 있으면 빠른 날짜가 먼저 */
const byNearest = (a: string | null, b: string | null) => (a && b ? a.localeCompare(b) : a ? -1 : b ? 1 : 0);

/** 방송 건별 가장 가까운 미완료 일정 날짜. 지난 미완료 일정도 포함하며, 날짜 미정·완료 일정은 세지 않는다 */
export function nearestOpenDates(schedules: Pick<BroadcastSchedule, 'project_id' | 'start_date' | 'status'>[]) {
  const nearest = new Map<string, string>();
  for (const s of schedules) {
    if (s.status === '완료' || !s.start_date) continue;
    const current = nearest.get(s.project_id);
    if (!current || s.start_date < current) nearest.set(s.project_id, s.start_date);
  }
  return nearest;
}

export interface TimelineChannelGroup<T> { channel: string; nearest: string | null; projects: T[] }

/**
 * 타임라인 묶음: 홈쇼핑사 → 상품.
 * 홈쇼핑사는 가장 가까운 미완료 일정이 있는 곳부터, 없으면 이름순.
 * 묶음 안의 상품도 가까운 일정순, 그다음 상품명순.
 */
export function groupTimelineByChannel<T extends { id: string; product: string; channel: string }>(
  projects: T[], schedules: Pick<BroadcastSchedule, 'project_id' | 'start_date' | 'status'>[],
): TimelineChannelGroup<T>[] {
  const nearest = nearestOpenDates(schedules);
  const at = (p: T) => nearest.get(p.id) ?? null;
  const byChannel = new Map<string, T[]>();
  for (const p of projects) byChannel.set(p.channel, [...(byChannel.get(p.channel) ?? []), p]);
  return Array.from(byChannel, ([channel, items]) => {
    const sorted = [...items].sort((a, b) => byNearest(at(a), at(b)) || byName(a.product, b.product) || a.id.localeCompare(b.id));
    return { channel, nearest: sorted.length ? at(sorted[0]) : null, projects: sorted };
  }).sort((a, b) => byNearest(a.nearest, b.nearest) || byName(a.channel, b.channel));
}
