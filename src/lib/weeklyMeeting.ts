import { addDays, format, parseISO, startOfWeek } from 'date-fns';
import { getDaysLeft, isOngoingTask, isStaleTask } from '@/lib/taskBuckets';

/** 월요일에 시작하는 주. end는 다음 주 월요일 0시(포함하지 않음) */
export function weekRange(date: Date = new Date()) {
  const start = startOfWeek(date, { weekStartsOn: 1 });
  return { start, end: addDays(start, 7) };
}

export const weekParam = (start: Date) => format(start, 'yyyy-MM-dd');

/** 주소의 week 값(yyyy-MM-dd, 아무 요일)을 그 주의 월요일로. 잘못된 값이면 이번 주 */
export function parseWeekParam(value: string | null, now: Date = new Date()): Date {
  if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const d = parseISO(value);
    if (!Number.isNaN(d.getTime())) return weekRange(d).start;
  }
  return weekRange(now).start;
}

export const weekLabel = (start: Date) => `${format(start, 'yyyy.MM.dd')} ~ ${format(addDays(start, 6), 'MM.dd')}`;

export type WeeklyMetric = 'done' | 'inProgress' | 'overdue' | 'stale' | 'nextWeek';

export const WEEKLY_METRICS: { key: WeeklyMetric; label: string }[] = [
  { key: 'done', label: '완료' },
  { key: 'inProgress', label: '진행 중' },
  { key: 'overdue', label: '기한 초과' },
  { key: 'stale', label: '정체' },
  { key: 'nextWeek', label: '다음 주 마감' },
];

export interface WeeklyCard extends Record<WeeklyMetric, any[]> {
  profile: any;
}

const byDue = (a: any, b: any) => String(a.due_date || '').localeCompare(String(b.due_date || ''));

/**
 * 담당자별 주간회의 카드. 퇴사자와 담당자 없는 업무는 빼고, 업무가 있는 사람만 만든다.
 * 완료는 선택한 주 기준(서버 조회 결과), 진행 중·기한 초과·정체는 현재 기준,
 * 다음 주 마감은 선택한 주의 다음 주 기준이다.
 */
export function buildWeeklyCards(opts: {
  liveTasks: any[];
  doneRows: any[];
  profiles: any[];
  weekStart: Date;
  now?: Date;
  /** 일반 직원이면 본인 프로필 id만 */
  onlyProfileId?: string | null;
}): WeeklyCard[] {
  const now = opts.now ?? new Date();
  const nextStart = format(addDays(opts.weekStart, 7), 'yyyy-MM-dd');
  const nextEnd = format(addDays(opts.weekStart, 13), 'yyyy-MM-dd');
  const people = opts.profiles.filter(p => !p.deleted_at && (!opts.onlyProfileId || p.id === opts.onlyProfileId));
  const cards = new Map<string, WeeklyCard>(people.map(p => [p.id, { profile: p, done: [], inProgress: [], overdue: [], stale: [], nextWeek: [] }]));
  const hasOpen = new Set<string>();

  for (const t of opts.liveTasks) {
    const card = t.assignee_id ? cards.get(t.assignee_id) : undefined;
    if (!card || t.status === 'done') continue;
    hasOpen.add(t.assignee_id);
    if (t.status === 'scheduled') continue;
    if (t.status === 'in-progress' || t.status === 'review') card.inProgress.push(t);
    const days = isOngoingTask(t) ? null : getDaysLeft(t.due_date, now);
    if (days !== null && days < 0) card.overdue.push(t);
    if (isStaleTask(t, now)) card.stale.push(t);
    if (t.due_date && !isOngoingTask(t) && t.due_date >= nextStart && t.due_date <= nextEnd) card.nextWeek.push(t);
  }
  for (const t of opts.doneRows) {
    const card = t.assignee_id ? cards.get(t.assignee_id) : undefined;
    if (card) card.done.push(t);
  }

  return [...cards.values()]
    .filter(c => c.done.length > 0 || hasOpen.has(c.profile.id))
    .map(c => ({ ...c, overdue: c.overdue.sort(byDue), nextWeek: c.nextWeek.sort(byDue) }));
}

export function weeklyTotals(cards: WeeklyCard[]) {
  return cards.reduce(
    (acc, c) => ({ overdue: acc.overdue + c.overdue.length, stale: acc.stale + c.stale.length, done: acc.done + c.done.length }),
    { overdue: 0, stale: 0, done: 0 },
  );
}
