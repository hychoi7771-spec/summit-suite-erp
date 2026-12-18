import { addDays, differenceInDays, endOfWeek, format, parseISO, startOfDay } from 'date-fns';

/** 마감기일을 특정할 수 없는 업무: '상시(완료 시 종결)' 표시용 태그 */
export const ONGOING_TAG = '상시';
/** 미완료 업무가 이 일수 넘게 변경이 없으면 정체로 본다 */
export const STALE_DAYS = 30;
/** 보드·리스트·첫 로딩에 포함하는 완료 업무 범위(일) */
export const RECENT_DONE_DAYS = 14;

export type TaskStatus = 'todo' | 'in-progress' | 'review' | 'done' | 'scheduled';

export const STATUS_LABELS: Record<string, string> = {
  todo: '할 일',
  'in-progress': '진행 중',
  review: '검토',
  done: '완료',
  scheduled: '예약',
};

/** 빠른 상태 이동 순서 ('예약'은 시작일에 자동으로 '할 일'이 되므로 제외) */
export const STATUS_ORDER: TaskStatus[] = ['todo', 'in-progress', 'review', 'done'];

export type TodayBucket = 'overdue' | 'today' | 'week' | 'ongoing' | 'stale' | 'later';

/** 화면에 보여주는 묶음 순서 */
export const TODAY_BUCKET_ORDER: TodayBucket[] = ['overdue', 'today', 'week', 'ongoing', 'stale', 'later'];

export const TODAY_BUCKET_LABELS: Record<TodayBucket, string> = {
  overdue: '기한 초과',
  today: '오늘 마감',
  week: '이번 주',
  ongoing: '진행 중 (기한 없음·상시)',
  stale: '정체 업무',
  later: '다음 주 이후 마감',
};

export const localDateISO = (d: Date = new Date()) => format(d, 'yyyy-MM-dd');

export const isOngoingTask = (task: any) => Array.isArray(task?.tags) && task.tags.includes(ONGOING_TAG);

export const withOngoingTag = (tags: any, ongoing: boolean) => {
  const base = (Array.isArray(tags) ? tags : []).filter((t: string) => t !== ONGOING_TAG);
  return ongoing ? [...base, ONGOING_TAG] : base;
};

export const getDaysLeft = (dueDate: string | null | undefined, now: Date = new Date()) => {
  if (!dueDate) return null;
  return differenceInDays(startOfDay(parseISO(dueDate)), startOfDay(now));
};

/** 미완료이면서 updated_at이 30일 넘게 바뀌지 않은 업무 */
export const isStaleTask = (task: any, now: Date = new Date()) => {
  if (!task || task.status === 'done' || !task.updated_at) return false;
  return new Date(task.updated_at).getTime() < addDays(now, -STALE_DAYS).getTime();
};

export const recentDoneCutoff = (now: Date = new Date()) => addDays(now, -RECENT_DONE_DAYS);

/** 완료 업무 중 최근 14일 안에 변경된 것만 보드·리스트에 남긴다 */
export const isRecentDone = (task: any, now: Date = new Date()) =>
  task?.status === 'done' && !!task.updated_at &&
  new Date(task.updated_at).getTime() >= recentDoneCutoff(now).getTime();

/** 보드·리스트·오늘 탭에 올릴 업무인지: 미완료 전부 + 최근 완료 */
export const isBoardTask = (task: any, now: Date = new Date()) =>
  task?.status !== 'done' || isRecentDone(task, now);

/**
 * 오늘 탭 묶음 분류. 한 업무는 한 묶음에만 들어간다.
 * 우선순위: 기한 초과 > 오늘 마감 > 이번 주 > 정체 > 기한 없음·상시 > 다음 주 이후.
 * 완료·예약 업무는 오늘 탭에 올리지 않는다(null).
 */
export function classifyTask(task: any, now: Date = new Date()): TodayBucket | null {
  if (!task || task.status === 'done' || task.status === 'scheduled') return null;
  const days = isOngoingTask(task) ? null : getDaysLeft(task.due_date, now);
  if (days !== null && days < 0) return 'overdue';
  if (days === 0) return 'today';
  if (days !== null) {
    const weekEnd = startOfDay(endOfWeek(now, { weekStartsOn: 1 }));
    if (parseISO(task.due_date).getTime() <= weekEnd.getTime()) return 'week';
  }
  if (isStaleTask(task, now)) return 'stale';
  if (days === null) return 'ongoing';
  return 'later';
}

export function bucketTasks(tasks: any[], now: Date = new Date()): Record<TodayBucket, any[]> {
  const out: Record<TodayBucket, any[]> = { overdue: [], today: [], week: [], ongoing: [], stale: [], later: [] };
  tasks.forEach(t => {
    const b = classifyTask(t, now);
    if (b) out[b].push(t);
  });
  const byDue = (a: any, b: any) => String(a.due_date || '').localeCompare(String(b.due_date || ''));
  const byUpdated = (a: any, b: any) => String(a.updated_at || '').localeCompare(String(b.updated_at || ''));
  out.overdue.sort(byDue);
  out.week.sort(byDue);
  out.later.sort(byDue);
  out.stale.sort(byUpdated);
  out.ongoing.sort((a, b) => byUpdated(b, a));
  return out;
}

export const normalizeTitle = (title: string | null | undefined) =>
  String(title || '').trim().replace(/\s+/g, ' ').toLowerCase();

/** 불러온 목록 안에서 같은 담당자의 같은 제목 업무 수 */
export function countSameTitle(tasks: any[], assigneeId: string | null | undefined, title: string) {
  const key = normalizeTitle(title);
  if (!key || !assigneeId) return 0;
  return tasks.filter(t => t.assignee_id === assigneeId && normalizeTitle(t.title) === key).length;
}

export interface RepeatGroup { key: string; title: string; assignee_id: string | null; items: any[] }

/** 같은 담당자·같은 제목 업무를 묶는다(주어진 목록 범위 안에서만). 첫 등장 순서를 유지한다. */
export function groupRepeatedTasks(tasks: any[]): RepeatGroup[] {
  const map = new Map<string, RepeatGroup>();
  tasks.forEach(t => {
    const key = `${t.assignee_id || ''}::${normalizeTitle(t.title)}`;
    const g = map.get(key);
    if (g) g.items.push(t);
    else map.set(key, { key, title: t.title, assignee_id: t.assignee_id || null, items: [t] });
  });
  return [...map.values()];
}

/** 실시간 변경 1건을 로컬 목록에 반영한다(전체 재조회 없음). */
export function applyTaskChange(
  list: any[],
  change: { eventType: 'INSERT' | 'UPDATE' | 'DELETE'; new?: any; old?: any },
): any[] {
  if (change.eventType === 'DELETE') {
    const id = change.old?.id;
    return id ? list.filter(t => t.id !== id) : list;
  }
  const row = change.new;
  if (!row?.id) return list;
  const idx = list.findIndex(t => t.id === row.id);
  if (idx === -1) return [...list, row];
  const next = list.slice();
  next[idx] = { ...list[idx], ...row };
  return next;
}

/** 기존 업무 수정·삭제 규칙: 대표·총괄이사 또는 해당 담당자만 가능 */
export function canManageTask(task: { assignee_id?: string | null } | null, profileId: string | null | undefined, role: string | null | undefined) {
  if (!task) return false;
  return role === 'ceo' || role === 'general_director' || (!!profileId && task.assignee_id === profileId);
}
