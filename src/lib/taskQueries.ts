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
export async function fetchAllTaskRows(build: (q: any) => any = q => q, columns = '*'): Promise<any[]> {
  const all: any[] = [];
  let total: number | null = null;
  for (let guard = 0; guard < 200; guard++) {
    const base = (supabase as any).from('tasks').select(columns, total === null ? { count: 'exact' } : undefined);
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
    .or(`start_date.lte.${e},and(start_date.is.null,created_at.lt.${createdBefore})`)
    .or(`due_date.gte.${s},and(due_date.is.null,start_date.gte.${s2}),and(due_date.is.null,start_date.is.null,created_at.gte.${createdAfter})`));
}

/**
 * 제목·설명 검색용 PostgREST or 필터. 검색어는 그대로의 글자로만 찾는다.
 * - LIKE 와일드카드(% _)와 백슬래시는 이스케이프한다.
 * - 값을 큰따옴표로 감싸 쉼표·괄호·마침표가 필터 문법으로 해석되지 않게 한다.
 * - PostgREST가 *를 %로 바꾸므로 *는 한 글자 와일드카드(_)로 낮춘다(글자 그대로의 *도 포함해 찾는다).
 */
export function buildTaskSearchFilter(raw: string): string | null {
  const term = String(raw || '').trim().slice(0, 100);
  if (!term) return null;
  const like = term.replace(/[\\%_]/g, m => `\\${m}`).replace(/\*/g, '_');
  const quoted = `"%${like.replace(/[\\"]/g, m => `\\${m}`)}%"`;
  return `title.ilike.${quoted},description.ilike.${quoted}`;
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

/** 완료 보관함: 서버 페이지네이션 50건 + 정확한 전체 건수 */
export async function fetchArchivePage(p: ArchiveParams): Promise<{ rows: any[]; total: number }> {
  let q: any = supabase.from('tasks').select('*', { count: 'exact' }).eq('status', 'done' as any);
  if (/^\d{4}-\d{2}$/.test(p.month)) {
    const [y, m] = p.month.split('-').map(Number);
    q = q.gte('updated_at', new Date(y, m - 1, 1).toISOString()).lt('updated_at', new Date(y, m, 1).toISOString());
  }
  if (p.assignee === '__unassigned__') q = q.is('assignee_id', null);
  else if (p.assignee !== 'all') q = q.eq('assignee_id', p.assignee);
  if (p.category === '__none__') q = q.is('category_id', null);
  else if (p.category !== 'all') q = q.eq('category_id', p.category);
  const search = buildTaskSearchFilter(p.search);
  if (search) q = q.or(search);
  const from = p.page * ARCHIVE_PAGE_SIZE;
  const { data, error, count } = await q
    .order('updated_at', { ascending: false })
    .order('id', { ascending: false })
    .range(from, from + ARCHIVE_PAGE_SIZE - 1);
  if (error) throw error;
  return { rows: data || [], total: count ?? 0 };
}

export type ReportDateField = 'created_at' | 'due_date' | 'start_date' | 'updated_at';

/** 업무 리포트: 지정한 기간(없으면 전체 기간)의 업무를 그때 조회한다 */
export function fetchTasksForReport(field: ReportDateField, from: string, to: string) {
  const isTimestamp = field === 'created_at' || field === 'updated_at';
  return fetchAllTaskRows(q => {
    let r = q;
    if (from) r = r.gte(field, isTimestamp ? `${from}T00:00:00+00:00` : from);
    if (to) r = isTimestamp
      ? r.lt(field, `${format(addDays(new Date(`${to}T00:00:00`), 1), 'yyyy-MM-dd')}T00:00:00+00:00`)
      : r.lte(field, to);
    return r;
  });
}
