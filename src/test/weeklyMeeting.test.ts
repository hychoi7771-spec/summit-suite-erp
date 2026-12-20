import { describe, expect, it, vi, beforeEach } from 'vitest';

const db = vi.hoisted(() => ({ tasks: [] as any[], history: [] as any[], failOn: '' }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: (table: string) => {
  const filters: ((r: any) => boolean)[] = [];
  const q: any = {};
  q.select = () => q;
  q.order = () => q;
  q.eq = (c: string, v: any) => { filters.push(r => r[c] === v); return q; };
  q.in = (c: string, v: any[]) => { filters.push(r => v.includes(r[c])); return q; };
  q.gte = (c: string, v: any) => { filters.push(r => r[c] >= v); return q; };
  q.lt = (c: string, v: any) => { filters.push(r => r[c] < v); return q; };
  q.range = (from: number, to: number) => {
    if (db.failOn === table) return Promise.resolve({ data: null, error: new Error('fail') });
    const rows = (table === 'tasks' ? db.tasks : db.history).filter(r => filters.every(f => f(r)));
    return Promise.resolve({ data: rows.slice(from, to + 1), count: rows.length, error: null });
  };
  return q;
} } }));

import { fetchWeeklyDone } from '@/lib/taskQueries';
import { buildWeeklyCards, parseWeekParam, weekRange, weeklyTotals } from '@/lib/weeklyMeeting';

const start = new Date('2026-12-14T00:00:00.000Z');
const end = new Date('2026-12-21T00:00:00.000Z');
const done = (id: string, updated_at: string, assignee_id = 'a') => ({ id, status: 'done', updated_at, assignee_id });
const hist = (task_id: string, created_at: string) => ({ id: `${task_id}-${created_at}`, task_id, field_name: 'status', new_value: 'done', created_at });

beforeEach(() => { db.tasks = []; db.history = []; db.failOn = ''; });

describe('주간회의 완료 업무 조회', () => {
  it('완료 기록이 그 주에 있는 업무를 우선 센다', async () => {
    db.tasks = [done('t1', '2026-12-25T00:00:00.000Z')]; // 이후 수정되어 변경일은 다른 주
    db.history = [hist('t1', '2026-12-15T03:00:00.000Z')];
    const rows = await fetchWeeklyDone(start, end);
    expect(rows.map(r => [r.id, r._doneSource])).toEqual([['t1', 'history']]);
  });
  it('완료 기록이 없으면 변경일 기준으로 넣고 그렇게 표시한다', async () => {
    db.tasks = [done('t2', '2026-12-16T00:00:00.000Z')];
    const rows = await fetchWeeklyDone(start, end);
    expect(rows.map(r => [r.id, r._doneSource])).toEqual([['t2', 'updated']]);
  });
  it('완료 기록이 다른 주에 있으면 이번 주 완료로 세지 않는다', async () => {
    db.tasks = [done('t3', '2026-12-16T00:00:00.000Z')];
    db.history = [hist('t3', '2026-12-01T00:00:00.000Z')];
    expect(await fetchWeeklyDone(start, end)).toEqual([]);
  });
  it('기록 뒤 다시 열린(완료가 아닌) 업무는 세지 않는다', async () => {
    db.tasks = [{ id: 't4', status: 'todo', updated_at: '2026-12-16T00:00:00.000Z', assignee_id: 'a' }];
    db.history = [hist('t4', '2026-12-15T00:00:00.000Z')];
    expect(await fetchWeeklyDone(start, end)).toEqual([]);
  });
  it('일반 직원은 본인 업무만 조회한다', async () => {
    db.tasks = [done('mine', '2026-12-16T00:00:00.000Z', 'a'), done('other', '2026-12-16T00:00:00.000Z', 'b')];
    expect((await fetchWeeklyDone(start, end, 'a')).map(r => r.id)).toEqual(['mine']);
  });
  it('1,000건이 넘어도 누락 없이 센다', async () => {
    db.tasks = Array.from({ length: 1205 }, (_, i) => done(`t${i}`, '2026-12-16T00:00:00.000Z'));
    expect(await fetchWeeklyDone(start, end)).toHaveLength(1205);
  });
  it('조회에 실패하면 일부만 돌려주지 않고 실패한다', async () => {
    db.failOn = 'task_history';
    await expect(fetchWeeklyDone(start, end)).rejects.toThrow();
  });
});

describe('주간회의 카드', () => {
  const now = new Date(2026, 11, 17); // 목요일
  const weekStart = weekRange(now).start;
  const profiles = [{ id: 'a', name_kr: '[예시] 가' }, { id: 'b', name_kr: '[예시] 나' }, { id: 'gone', name_kr: '[예시] 퇴사', deleted_at: '2026-11-01' }, { id: 'idle', name_kr: '[예시] 무' }];
  const fresh = new Date(2026, 11, 16).toISOString();
  const old = new Date(2026, 10, 1).toISOString();
  const live = [
    { id: '1', assignee_id: 'a', status: 'in-progress', due_date: '2026-12-10', updated_at: fresh },
    { id: '2', assignee_id: 'a', status: 'todo', due_date: null, updated_at: old },
    { id: '3', assignee_id: 'a', status: 'todo', due_date: '2026-12-23', updated_at: fresh },
    { id: '4', assignee_id: 'b', status: 'review', due_date: '2026-12-28', updated_at: fresh },
    { id: '5', assignee_id: 'gone', status: 'todo', due_date: '2026-12-01', updated_at: fresh },
    { id: '6', assignee_id: 'a', status: 'scheduled', due_date: '2026-12-22', updated_at: fresh },
  ];

  it('주는 월요일에 시작한다', () => {
    expect(weekStart.getDay()).toBe(1);
    expect(parseWeekParam('2026-12-20', now).getDate()).toBe(14); // 일요일은 그 주 월요일(14일)에 속한다
    expect(parseWeekParam('잘못된값', now).getTime()).toBe(weekStart.getTime());
  });
  it('담당자별로 완료·진행 중·기한 초과·정체·다음 주 마감을 나눈다', () => {
    const cards = buildWeeklyCards({ liveTasks: live, doneRows: [{ id: 'd', assignee_id: 'a' }], profiles, weekStart, now });
    const a = cards.find(c => c.profile.id === 'a')!;
    expect([a.done.length, a.inProgress.length, a.overdue.length, a.stale.length, a.nextWeek.length]).toEqual([1, 1, 1, 1, 1]);
    expect(a.nextWeek[0].id).toBe('3'); // 예약 업무는 넣지 않는다
    expect(weeklyTotals(cards)).toEqual({ overdue: 1, stale: 1, done: 1 });
  });
  it('퇴사자와 업무가 없는 사람은 카드에 없다', () => {
    const cards = buildWeeklyCards({ liveTasks: live, doneRows: [], profiles, weekStart, now });
    expect(cards.map(c => c.profile.id).sort()).toEqual(['a', 'b']);
  });
  it('일반 직원은 본인 카드만 본다', () => {
    const cards = buildWeeklyCards({ liveTasks: live, doneRows: [], profiles, weekStart, now, onlyProfileId: 'b' });
    expect(cards.map(c => c.profile.id)).toEqual(['b']);
  });
});
