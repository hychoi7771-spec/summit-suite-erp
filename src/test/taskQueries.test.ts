import { describe, expect, it, vi } from 'vitest';

vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));

import { buildTaskSearchFilter } from '@/lib/taskQueries';

describe('완료 보관함 검색어 처리', () => {
  it('빈 검색어는 필터를 만들지 않는다', () => {
    expect(buildTaskSearchFilter('   ')).toBeNull();
  });
  it('제목과 설명을 함께 찾는다', () => {
    expect(buildTaskSearchFilter('떡국')).toBe('title.ilike."%떡국%",description.ilike."%떡국%"');
  });
  it('쉼표·괄호는 따옴표 안에 넣어 필터 문법으로 해석되지 않게 한다', () => {
    expect(buildTaskSearchFilter('a,b(c)')).toBe('title.ilike."%a,b(c)%",description.ilike."%a,b(c)%"');
  });
  it('% 와 _ 는 글자 그대로 찾도록 이스케이프한다', () => {
    expect(buildTaskSearchFilter('50%_할인')).toContain('"%50\\\\%\\\\_할인%"');
  });
  it('따옴표와 백슬래시를 이스케이프한다', () => {
    expect(buildTaskSearchFilter('"견적"')).toContain('"%\\"견적\\"%"');
    expect(buildTaskSearchFilter('a\\b')).toContain('"%a\\\\\\\\b%"');
  });
  it('* 는 전체 와일드카드가 되지 않는다', () => {
    expect(buildTaskSearchFilter('a*b')).toContain('"%a_b%"');
  });
});
