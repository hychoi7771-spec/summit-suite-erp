import { describe, expect, it } from 'vitest';
import {
  applyTaskChange, bucketTasks, canManageTask, classifyTask, countSameTitle, groupRepeatedTasks, isBoardTask, isStaleTask,
} from '@/lib/taskBuckets';

// 2026-12-17(목) 정오 기준. 이번 주는 12/14(월)~12/20(일).
const now = new Date(2026, 11, 17, 12, 0, 0);
const daysAgo = (n: number) => new Date(now.getTime() - n * 86400000).toISOString();
const task = (over: Record<string, any>) => ({ id: 'x', status: 'todo', due_date: null, tags: [], updated_at: daysAgo(1), ...over });

describe('오늘 탭 묶음 분류', () => {
  it('마감일이 지난 미완료 업무는 기한 초과', () => {
    expect(classifyTask(task({ due_date: '2026-12-16' }), now)).toBe('overdue');
  });
  it('오늘이 마감이면 오늘 마감', () => {
    expect(classifyTask(task({ due_date: '2026-12-17' }), now)).toBe('today');
  });
  it('이번 주 일요일까지 마감이면 이번 주, 다음 주 월요일부터는 다음 주 이후', () => {
    expect(classifyTask(task({ due_date: '2026-12-20' }), now)).toBe('week');
    expect(classifyTask(task({ due_date: '2026-12-21' }), now)).toBe('later');
  });
  it('기한 없음·상시 업무는 진행 중 묶음', () => {
    expect(classifyTask(task({ status: 'in-progress' }), now)).toBe('ongoing');
    expect(classifyTask(task({ due_date: '2026-12-01', tags: ['상시'] }), now)).toBe('ongoing');
  });
  it('미완료이면서 30일 넘게 변경이 없으면 정체', () => {
    expect(isStaleTask(task({ updated_at: daysAgo(31) }), now)).toBe(true);
    expect(isStaleTask(task({ updated_at: daysAgo(29) }), now)).toBe(false);
    expect(isStaleTask(task({ status: 'done', updated_at: daysAgo(90) }), now)).toBe(false);
    expect(classifyTask(task({ status: 'review', updated_at: daysAgo(45) }), now)).toBe('stale');
  });
  it('한 업무는 한 묶음에만 들어간다: 기한 초과가 정체보다 우선', () => {
    const t = task({ due_date: '2026-11-01', updated_at: daysAgo(60) });
    const buckets = bucketTasks([t], now);
    expect(buckets.overdue).toHaveLength(1);
    expect(Object.values(buckets).flat()).toHaveLength(1);
  });
  it('완료·예약 업무는 오늘 탭에 올리지 않는다', () => {
    expect(classifyTask(task({ status: 'done', due_date: '2026-12-01' }), now)).toBeNull();
    expect(classifyTask(task({ status: 'scheduled', due_date: '2026-12-17' }), now)).toBeNull();
  });
});

describe('보드에 올리는 업무 범위', () => {
  it('미완료는 전부, 완료는 최근 14일 안에 변경된 것만', () => {
    expect(isBoardTask(task({ status: 'review', updated_at: daysAgo(200) }), now)).toBe(true);
    expect(isBoardTask(task({ status: 'done', updated_at: daysAgo(13) }), now)).toBe(true);
    expect(isBoardTask(task({ status: 'done', updated_at: daysAgo(15) }), now)).toBe(false);
  });
});

describe('실시간 변경 반영', () => {
  const list = [{ id: 'a', title: 'A', status: 'todo' }, { id: 'b', title: 'B', status: 'todo' }];
  it('INSERT는 추가, UPDATE는 해당 행만 교체, DELETE는 해당 행만 제거', () => {
    expect(applyTaskChange(list, { eventType: 'INSERT', new: { id: 'c', title: 'C' } })).toHaveLength(3);
    const updated = applyTaskChange(list, { eventType: 'UPDATE', new: { id: 'b', title: 'B', status: 'done' } });
    expect(updated.find(t => t.id === 'b')?.status).toBe('done');
    expect(updated[0]).toBe(list[0]);
    expect(applyTaskChange(list, { eventType: 'DELETE', old: { id: 'a' } }).map(t => t.id)).toEqual(['b']);
  });
  it('같은 행의 INSERT가 다시 와도 중복되지 않는다', () => {
    expect(applyTaskChange(list, { eventType: 'INSERT', new: { id: 'a', title: 'A2' } })).toHaveLength(2);
  });
});

describe('반복 업무', () => {
  const rows = [
    { id: '1', assignee_id: 'p1', title: '주간 재고 점검' },
    { id: '2', assignee_id: 'p1', title: ' 주간  재고 점검 ' },
    { id: '3', assignee_id: 'p1', title: '주간 재고 점검' },
    { id: '4', assignee_id: 'p2', title: '주간 재고 점검' },
  ];
  it('같은 담당자의 같은 제목만 센다', () => {
    expect(countSameTitle(rows, 'p1', '주간 재고 점검')).toBe(3);
    expect(countSameTitle(rows, 'p2', '주간 재고 점검')).toBe(1);
    expect(countSameTitle(rows, 'p1', '')).toBe(0);
  });
  it('보관함 묶기는 담당자와 제목이 모두 같을 때만 묶는다', () => {
    const groups = groupRepeatedTasks(rows);
    expect(groups.map(g => g.items.length)).toEqual([3, 1]);
  });
});


describe('기존 업무 수정·삭제 권한 유지', () => {
  it('직원은 본인 담당 업무만 관리한다', () => {
    expect(canManageTask({ assignee_id: 'me' }, 'me', 'staff')).toBe(true);
    expect(canManageTask({ assignee_id: 'other' }, 'me', 'staff')).toBe(false);
    expect(canManageTask({ assignee_id: null }, 'me', 'staff')).toBe(false);
  });
  it('ceo와 general_director는 다른 담당자의 업무도 관리한다', () => {
    expect(canManageTask({ assignee_id: 'other' }, 'me', 'ceo')).toBe(true);
    expect(canManageTask({ assignee_id: 'other' }, 'me', 'general_director')).toBe(true);
    expect(canManageTask({ assignee_id: 'other' }, 'me', 'managing_director')).toBe(false);
  });
});
