import { describe, expect, it, vi } from 'vitest';
vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));
import { buildRepeatSuggestions, repeatTitleKey, templatePrefillFromTask } from '@/lib/taskRepeat';
import { SKIP_OFFDAYS_TAG, buildTaskRow, isDueToday, nextRunDate, type TaskTemplate } from '@/lib/taskTemplates';

const tpl = (over: Partial<TaskTemplate>): TaskTemplate => ({
  id: 't', created_by: 'p', name: 'n', title: '발주 업무', description: null, priority: 'medium', category_id: null,
  assignee_id: 'p', project_name: null, tags: [], recurrence: 'daily', weekdays: [], month_day: null, due_offset_days: 0,
  is_active: true, last_generated_date: null, ...over,
});
const many = (title: (i: number) => string, n: number, extra: any = {}) =>
  Array.from({ length: n }, (_, i) => ({ id: `${title(0)}-${i}`, title: title(i), assignee_id: 'p', created_at: `2026-12-${String(i + 1).padStart(2, '0')}`, ...extra }));

describe('자주 반복한 업무 추천', () => {
  it('공백·숫자·기호 차이는 같은 제목으로 본다', () => {
    expect(repeatTitleKey('이카운트 일일 판매 등록 (12/19)')).toBe(repeatTitleKey('이카운트 일일판매등록 12.20'));
    expect(repeatTitleKey('발주 업무')).not.toBe(repeatTitleKey('출고 업무'));
  });
  it('5건 이상만, 많은 순으로 상위 5개를 추천한다', () => {
    const rows = [
      ...many(i => `발주 업무 ${i}`, 5),
      ...many(() => '4건뿐인 업무', 4),
      ...many(i => `이카운트 일일 판매 등록 12/${i}`, 8),
      ...['가', '나', '다', '라', '마'].flatMap(c => many(() => `${c}업무`, 6)),
    ];
    const out = buildRepeatSuggestions(rows);
    expect(out).toHaveLength(5);
    expect(out[0].count).toBe(8);
    expect(out.some(s => s.sample.title.startsWith('4건뿐'))).toBe(false);
    expect(out.some(s => s.sample.title.startsWith('발주'))).toBe(false); // 6건짜리 5개에 밀려 빠진다
  });
  it('이미 템플릿이 있는 제목은 추천하지 않는다', () => {
    const rows = many(i => `발주 업무 ${i}`, 6);
    expect(buildRepeatSuggestions(rows, [{ title: '발주 업무', assignee_id: 'p' }], 'p')).toHaveLength(0);
    expect(buildRepeatSuggestions(rows, [{ title: '발주 업무', assignee_id: 'other' }], 'p')).toHaveLength(1);
  });
  it('업무 내용을 템플릿 입력란으로 옮긴다', () => {
    expect(templatePrefillFromTask({ title: 'a', description: null, priority: 'high', category_id: 'c', assignee_id: 'p', project_name: 'x', status: 'done' }))
      .toEqual({ title: 'a', description: '', priority: 'high', category_id: 'c', assignee_id: 'p', project_name: 'x' });
  });
});

describe('반복 템플릿 생성일', () => {
  const sat = new Date(2026, 11, 19); // 토요일
  const mon = new Date(2026, 11, 21);
  const offDay = (d: Date) => d.getDay() === 0 || d.getDay() === 6 || (d.getMonth() === 11 && d.getDate() === 21);

  it('매일 반복은 주말에도 생성한다(옵션이 꺼져 있을 때)', () => {
    expect(isDueToday(tpl({}), sat, offDay)).toBe(true);
  });
  it('주말·휴무일 건너뛰기를 켜면 그날은 생성하지 않는다', () => {
    const t = tpl({ tags: [SKIP_OFFDAYS_TAG] });
    expect(isDueToday(t, sat, offDay)).toBe(false);
    expect(isDueToday(t, mon, offDay)).toBe(false); // 회사 휴무일
    expect(isDueToday(t, new Date(2026, 11, 22), offDay)).toBe(true);
  });
  it('다음 생성 예정일은 휴무일을 건너뛴 날이다', () => {
    expect(nextRunDate(tpl({ tags: [SKIP_OFFDAYS_TAG] }), sat, offDay)).toBe('2026-12-22');
    expect(nextRunDate(tpl({}), sat, offDay)).toBe('2026-12-19');
  });
  it('오늘 이미 생성했으면 다음 날부터 찾는다', () => {
    expect(nextRunDate(tpl({ last_generated_date: '2026-12-19' }), sat, offDay)).toBe('2026-12-20');
  });
  it('매주·매월 반복의 다음 생성일', () => {
    expect(nextRunDate(tpl({ recurrence: 'weekly', weekdays: [4] }), sat, offDay)).toBe('2026-12-24');
    expect(nextRunDate(tpl({ recurrence: 'monthly', month_day: 31 }), new Date(2027, 1, 1), offDay)).toBe('2027-02-28');
  });
  it('꺼진 템플릿과 수동 템플릿은 예정일이 없다', () => {
    expect(nextRunDate(tpl({ is_active: false }), sat, offDay)).toBeNull();
    expect(nextRunDate(tpl({ recurrence: 'none' }), sat, offDay)).toBeNull();
  });
  it('건너뛰기 표시는 생성되는 업무의 태그에 넣지 않는다', () => {
    expect(buildTaskRow(tpl({ tags: [SKIP_OFFDAYS_TAG, '상시'] })).tags).toEqual(['상시']);
  });
});
