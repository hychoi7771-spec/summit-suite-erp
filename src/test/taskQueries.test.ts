import { describe, expect, it, vi, beforeEach } from 'vitest';
const fixtures = vi.hoisted(() => ({ responses: [] as any[], ranges: [] as number[][], filters: [] as any[], calls: [] as any[] }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => {
  const q: any = {};
  for (const key of ['select', 'eq', 'neq', 'gte', 'lte', 'lt', 'is', 'or', 'order']) q[key] = (...args: any[]) => { fixtures.calls.push([key, ...args]); return q; };
  q.range = (from: number, to: number) => { fixtures.ranges.push([from, to]); return Promise.resolve(fixtures.responses.shift()); };
  q.then = (ok: any, err: any) => Promise.resolve(fixtures.responses.shift()).then(ok, err);
  return q;
} } }));
import { ARCHIVE_PAGE_SIZE, buildTaskSearchFilter, fetchAllTaskRows, fetchArchivePage, fetchLiveTasks } from '@/lib/taskQueries';

beforeEach(() => { fixtures.responses = []; fixtures.ranges = []; fixtures.calls = []; });

describe('완료 보관함 검색어 처리', () => {
  it('빈 검색어는 필터를 만들지 않는다', () => expect(buildTaskSearchFilter('   ')).toBeNull());
  it('제목과 설명을 함께 찾는다', () => expect(buildTaskSearchFilter('떡국')).toBe('title.imatch."떡국",description.imatch."떡국"'));
  it('쉼표는 따옴표 안에 넣고 괄호는 글자로 찾는다', () => {
    expect(buildTaskSearchFilter('a,b(c)')).toBe('title.imatch."a,b\\\\(c\\\\)",description.imatch."a,b\\\\(c\\\\)"');
  });
  it('% 와 _ 는 글자 그대로 찾는다', () => expect(buildTaskSearchFilter('50%_할인')).toContain('"50%_할인"'));
  it('따옴표와 백슬래시를 이스케이프한다', () => {
    expect(buildTaskSearchFilter('"견적"')).toContain('"\\"견적\\""');
    expect(buildTaskSearchFilter('a\\b')).toContain('"a\\\\\\\\b"');
  });
  it('* 는 글자 그대로 찾으며 검색 범위를 넓히지 않는다', () => expect(buildTaskSearchFilter('a*b')).toContain('"a\\\\*b"'));
  it('정규식 문자를 전부 이스케이프한다', () => expect(buildTaskSearchFilter('.*[a]+')).toContain('"\\\\.\\\\*\\\\[a\\\\]\\\\+"'));
});

describe('업무 조회 페이지네이션', () => {
  it('1,000건 응답 뒤 나머지를 이어 읽는다', async () => {
    fixtures.responses = [{ data: Array.from({ length: 1000 }, (_, i) => ({ id: i })), count: 1001 }, { data: [{ id: 1000 }] }];
    expect(await fetchAllTaskRows()).toHaveLength(1001);
    expect(fixtures.ranges).toEqual([[0, 999], [1000, 1999]]);
  });
  it('응답 제한이 더 낮아도 받은 수만큼 계속 읽는다', async () => {
    fixtures.responses = [{ data: [{ id: 1 }, { id: 2 }], count: 5 }, { data: [{ id: 3 }, { id: 4 }] }, { data: [{ id: 5 }] }];
    expect(await fetchAllTaskRows()).toHaveLength(5);
    expect(fixtures.ranges.map(r => r[0])).toEqual([0, 2, 4]);
  });
  it('실패하면 일부 결과를 성공처럼 돌려주지 않는다', async () => {
    fixtures.responses = [{ data: [{ id: 1 }], count: 2 }, { error: new Error('failed') }];
    await expect(fetchAllTaskRows()).rejects.toThrow('failed');
  });
  it('보관함은 50건 한 쪽을 낮은 응답 제한에서도 채운다', async () => {
    fixtures.responses = [{ count: 70 }, { data: Array.from({ length: 20 }, (_, id) => ({ id })) }, { data: Array.from({ length: 20 }, (_, id) => ({ id: id + 20 })) }, { data: Array.from({ length: 10 }, (_, id) => ({ id: id + 40 })) }];
    const result = await fetchArchivePage({ page: 0, month: '', assignee: 'all', category: 'all', search: '' });
    expect(ARCHIVE_PAGE_SIZE).toBe(50);
    expect(result.rows).toHaveLength(50);
    expect(result.total).toBe(70);
    expect(fixtures.ranges).toEqual([[0, 49], [20, 49], [40, 49]]);
  });
  it('보관함 마지막 쪽은 전체 건수까지 읽는다', async () => {
    fixtures.responses = [{ count: 53 }, { data: [{ id: 50 }, { id: 51 }, { id: 52 }] }];
    const result = await fetchArchivePage({ page: 1, month: '', assignee: 'all', category: 'all', search: '' });
    expect(result.rows).toHaveLength(3);
    expect(fixtures.ranges).toEqual([[50, 52]]);
  });
  it('첫 조회는 미완료와 최근 14일 완료 조건으로 나뉜다', async () => {
    fixtures.responses = [{ data: [{ id: 'active' }], count: 1 }, { data: [{ id: 'recent' }], count: 1 }];
    expect(await fetchLiveTasks()).toHaveLength(2);
    expect(fixtures.calls).toContainEqual(['neq', 'status', 'done']);
    expect(fixtures.calls).toContainEqual(['eq', 'status', 'done']);
    const cutoff = fixtures.calls.find(c => c[0] === 'gte' && c[1] === 'updated_at')?.[2];
    expect(Math.round((Date.now() - new Date(cutoff).getTime()) / 86400000)).toBe(14);
  });
});
