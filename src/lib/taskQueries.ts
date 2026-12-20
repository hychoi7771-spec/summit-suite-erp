import { addDays, format } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';
import { recentDoneCutoff } from '@/lib/taskBuckets';

const PAGE = 1000;
export const ARCHIVE_PAGE_SIZE = 50;

/**
 * 조건에 맞는 업무를 끝까지 읽는다. 응답당 행 수 제한(기본 1,000)을 넘어도 누락되지 않도록
 * 고유 키(id)로 정렬해 받은 만큼 offset을 옮기고, 정확한 건수에 도달하거나 빈 응답이 올 때까지 반복한다.
 * 실패하면 조용히 일부만 돌려주지 않고 예외를 던진다.
 */
export async function fetchAllRowsStrict(table: string, build: (q: any) => any = q => q, columns = '*'): Promise<any[]> {
  const all: any[] = [];
  let total: number | null = null;
  while (true) {
    const base = (supabase as any).from(table).select(columns, total === null ? { count: 'exact' } : undefined);
    const { data, error, count } = await build(base).order('id', { ascending: true }).range(all.length, all.length + PAGE - 1);
    if (error) throw error;
    if (total === null && typeof count === 'number') total = count;
    const rows = data || [];
    all.push(...rows);
    if (rows.length === 0) break;
    if (total !== null && all.length >= total) break;
  }
  return all;
}

export const fetchAllTaskRows = (build: (q: any) => any = q => q, columns = '*'): Promise<any[]> =>
  fetchAllRowsStrict('tasks', build, columns);

const byPosition = (a: any, b: any) =>
  (a.position ?? 0) - (b.position ?? 0) || String(a.created_at || '').localeCompare(String(b.created_at || ''));

/** 첫 로딩: 미완료 전체 + 최근 14일 안에 변경된 완료 업무 */
export async function fetchLiveTasks(): Promise<any[]> {
  const cutoff = recentDoneCutoff().toISOString();
  const [active, recentDone] = await Promise.all([
    fetchAllTaskRows(q => q.neq('status', 'done')),
    fetchAllTaskRows(q => q.eq('status', 'done').gte('updated_at', cutoff)),
  ]);
  return [...active, ...recentDone].sort(byPosition);
}

/** 완료 업무 전체 건수(count 전용 쿼리) */
export async function fetchDoneTotal(): Promise<number> {
  const { count, error } = await supabase.from('tasks').select('id', { count: 'exact', head: true }).eq('status', 'done' as any);
  if (error) throw error;
  return count ?? 0;
}

/** 캘린더: 마감일이 해당 기간에 드는 완료 업무 */
export function fetchDoneByDueRange(fromISO: string, toISO: string) {
  return fetchAllTaskRows(q => q.eq('status', 'done').gte('due_date', fromISO).lte('due_date', toISO));
}

/**
 * 간트: 막대가 해당 기간과 겹치는 완료 업무.
 * 막대 시작 = start_date 또는 등록일, 끝 = due_date 또는 시작 + 2일 (GanttChart와 같은 기준).
 */
export function fetchDoneOverlappingRange(viewStart: Date, viewEnd: Date) {
  const s = format(viewStart, 'yyyy-MM-dd');
  const e = format(viewEnd, 'yyyy-MM-dd');
  const s2 = format(addDays(viewStart, -2), 'yyyy-MM-dd');
  const createdBefore = addDays(new Date(viewEnd.getFullYear(), viewEnd.getMonth(), viewEnd.getDate()), 1).toISOString();
  const createdAfter = addDays(new Date(viewStart.getFullYear(), viewStart.getMonth(), viewStart.getDate()), -2).toISOString();
  return fetchAllTaskRows(q => q
    .eq('status', 'done')
    .or(`and(or(start_date.lte.${e},and(start_date.is.null,created_at.lt.${createdBefore})),or(due_date.gte.${s},and(due_date.is.null,start_date.gte.${s2}),and(due_date.is.null,start_date.is.null,created_at.gte.${createdAfter})))`));
}

/** 모든 특수문자를 글자 그대로 찾는 대소문자 무시 검색. 사용자 정규식은 실행하지 않는다. */
export function buildTaskSearchFilter(raw: string): string | null {
  const term = String(raw || '').trim().slice(0, 100);
  if (!term) return null;
  const literal = term.replace(/[.*+?^${}()|[\]\\]/g, m => `\\${m}`);
  const quoted = `"${literal.replace(/[\\"]/g, m => `\\${m}`)}"`;
  return `title.imatch.${quoted},description.imatch.${quoted}`;
}

export interface ArchiveParams {
  page: number;
  /** yyyy-MM (최종 변경 월) */
  month: string;
  /** 'all' | '__unassigned__' | profile id */
  assignee: string;
  /** 'all' | '__none__' | category id */
  category: string;
  search: string;
}

function archiveFilter(q: any, p: ArchiveParams) {
  q = q.eq('status', 'done');
  if (/^\d{4}-\d{2}$/.test(p.month)) {
    const [y, m] = p.month.split('-').map(Number);
    if (m >= 1 && m <= 12) q = q.gte('updated_at', new Date(y, m - 1, 1).toISOString()).lt('updated_at', new Date(y, m, 1).toISOString());
  }
  if (p.assignee === '__unassigned__') q = q.is('assignee_id', null);
  else if (p.assignee !== 'all') q = q.eq('assignee_id', p.assignee);
  if (p.category === '__none__') q = q.is('category_id', null);
  else if (p.category !== 'all') q = q.eq('category_id', p.category);
  const search = buildTaskSearchFilter(p.search);
  return search ? q.or(search) : q;
}

export async function fetchArchiveCount(p: ArchiveParams): Promise<number> {
  const { count, error } = await archiveFilter(supabase.from('tasks').select('id', { count: 'exact', head: true }), p);
  if (error) throw error;
  return count ?? 0;
}

/** 완료 보관함: 응답 제한이 50보다 작아도 받은 만큼 이어 읽어 한 쪽을 채운다. */
export async function fetchArchivePage(p: ArchiveParams): Promise<{ rows: any[]; total: number; changed?: boolean }> {
  const total = await fetchArchiveCount(p);
  const from = Math.max(0, p.page) * ARCHIVE_PAGE_SIZE;
  const rows: any[] = [];
  const size = Math.min(ARCHIVE_PAGE_SIZE, Math.max(0, total - from));
  while (rows.length < size) {
    const { data, error } = await archiveFilter(supabase.from('tasks').select('*'), p)
      .order('updated_at', { ascending: false }).order('id', { ascending: false })
      .range(from + rows.length, from + size - 1);
    if (error) throw error;
    if (!data?.length) break;
    rows.push(...data);
  }
  return { rows, total, changed: false };
}

export type ReportDateField = 'created_at' | 'due_date' | 'start_date' | 'updated_at';

/** 업무 리포트: 지정한 기간(없으면 전체 기간)의 업무를 그때 조회한다 */
export function fetchTasksForReport(field: ReportDateField, from: string, to: string) {
  const isTimestamp = field === 'created_at' || field === 'updated_at';
  return fetchAllTaskRows(q => {
    let r = q;
    if (from) r = r.gte(field, isTimestamp ? new Date(`${from}T00:00:00`).toISOString() : from);
    if (to) r = isTimestamp
      ? r.lt(field, addDays(new Date(`${to}T00:00:00`), 1).toISOString())
      : r.lte(field, to);
    return r;
  });
}

const chunk = <T,>(arr: T[], size: number) => Array.from({ length: Math.ceil(arr.length / size) }, (_, i) => arr.slice(i * size, i * size + size));

/** 업무 한 건(알림에서 바로 열 때). 없거나 볼 수 없으면 null */
export async function fetchTaskById(id: string): Promise<any | null> {
  const { data, error } = await supabase.from('tasks').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return data;
}

export const REPEAT_WINDOW_DAYS = 90;

/** 자주 반복한 업무 추천용: 해당 담당자의 최근 90일 등록 업무를 누락 없이 읽는다(필요한 열만). */
export function fetchRecentTasksOfAssignee(assigneeId: string, now: Date = new Date()) {
  const since = addDays(now, -REPEAT_WINDOW_DAYS).toISOString();
  return fetchAllTaskRows(
    q => q.eq('assignee_id', assigneeId).eq('is_design_request', false).gte('created_at', since),
    'id,title,description,priority,category_id,assignee_id,project_name,created_at',
  );
}

export type DoneSource = 'history' | 'updated';

/**
 * 주간회의: 해당 주에 완료로 바뀐 업무.
 * 1) task_history의 status→done 기록이 그 주에 있는 업무(현재도 완료인 것)
 * 2) 완료 기록이 전혀 없는 완료 업무는 updated_at이 그 주에 드는 것(변경일 기준)
 * 기록이 다른 주에 있는 업무는 그 주의 완료로 보고 제외한다.
 */
export async function fetchWeeklyDone(start: Date, end: Date, assigneeId?: string | null): Promise<any[]> {
  const s = start.toISOString();
  const e = end.toISOString();
  const scope = (q: any) => (assigneeId ? q.eq('assignee_id', assigneeId) : q);
  const doneHistory = (q: any) => q.eq('field_name', 'status').eq('new_value', 'done');

  const hist = await fetchAllRowsStrict('task_history', q => doneHistory(q).gte('created_at', s).lt('created_at', e), 'id,task_id,created_at');
  const doneAt = new Map<string, string>();
  hist.forEach(h => { if (!doneAt.has(h.task_id) || doneAt.get(h.task_id)! < h.created_at) doneAt.set(h.task_id, h.created_at); });

  const out: any[] = [];
  for (const ids of chunk([...doneAt.keys()], 100)) {
    const rows = await fetchAllTaskRows(q => scope(q.eq('status', 'done').in('id', ids)));
    rows.forEach(t => out.push({ ...t, _doneSource: 'history' as DoneSource, _doneAt: doneAt.get(t.id) }));
  }

  const candidates = (await fetchAllTaskRows(q => scope(q.eq('status', 'done').gte('updated_at', s).lt('updated_at', e))))
    .filter(t => !doneAt.has(t.id));
  const recorded = new Set<string>();
  for (const ids of chunk(candidates.map(t => t.id), 100)) {
    const rows = await fetchAllRowsStrict('task_history', q => doneHistory(q).in('task_id', ids), 'id,task_id');
    rows.forEach(h => recorded.add(h.task_id));
  }
  candidates.forEach(t => { if (!recorded.has(t.id)) out.push({ ...t, _doneSource: 'updated' as DoneSource, _doneAt: t.updated_at }); });
  return out.sort((a, b) => String(b._doneAt).localeCompare(String(a._doneAt)));
}
