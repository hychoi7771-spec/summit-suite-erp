import { describe, expect, it } from 'vitest';
import { formatBadgeCount, groupNotifications, notificationTarget, tabOfType } from '@/lib/notificationGroups';

const row = (id: string, type: string, title: string, is_read = false) =>
  ({ id, type, title, message: null, related_id: null, is_read, created_at: `2026-12-20T00:00:${id.padStart(2, '0')}Z` });

describe('알림 묶기', () => {
  it('같은 유형·같은 제목이 이어지면 한 줄로 묶는다', () => {
    const groups = groupNotifications([row('1', 'task', '새 업무 등록'), row('2', 'task', '새 업무 등록'), row('3', 'task', '새 업무 등록', true)]);
    expect(groups).toHaveLength(1);
    expect(groups[0].items).toHaveLength(3);
    expect(groups[0].unread).toBe(2);
  });
  it('사이에 다른 알림이 끼면 따로 묶는다', () => {
    const groups = groupNotifications([row('1', 'task', '새 업무 등록'), row('2', 'approval', '결재 대기'), row('3', 'task', '새 업무 등록')]);
    expect(groups.map(g => g.items.length)).toEqual([1, 1, 1]);
  });
  it('제목이 같아도 유형이 다르면 묶지 않는다', () => {
    expect(groupNotifications([row('1', 'task', '알림'), row('2', 'expense', '알림')])).toHaveLength(2);
  });
});

describe('알림 유형과 배지', () => {
  it('유형을 탭으로 나눈다', () => {
    expect(tabOfType('task')).toBe('task');
    expect(tabOfType('leave')).toBe('approval');
    expect(tabOfType('leave_overlap')).toBe('approval');
    expect(tabOfType('stock_alert')).toBe('stock');
    expect(tabOfType('mention')).toBe('mention');
    expect(tabOfType('general')).toBe('all');
  });
  it('99를 넘으면 99+로 표시한다', () => {
    expect(formatBadgeCount(99)).toBe('99');
    expect(formatBadgeCount(100)).toBe('99+');
    expect(formatBadgeCount(4434)).toBe('99+');
  });
});

describe('알림을 눌렀을 때 이동할 화면', () => {
  const id = '11111111-2222-4333-8444-555555555555';
  it('related_id가 있으면 해당 업무·결재를 연다', () => {
    expect(notificationTarget({ type: 'task', related_id: id })).toBe(`/tasks?tab=today&task=${id}`);
    expect(notificationTarget({ type: 'approval', related_id: id })).toBe(`/approvals?tab=all&id=${id}`);
    expect(notificationTarget({ type: 'leave_overlap', related_id: id })).toBe(`/approvals?tab=all&id=${id}`);
  });
  it('related_id가 없으면 해당 화면으로 간다', () => {
    expect(notificationTarget({ type: 'task', related_id: null })).toBe('/tasks?tab=today');
    expect(notificationTarget({ type: 'stock_alert', related_id: null })).toBe('/stock-alerts');
  });
  it('형식이 맞지 않는 related_id는 주소에 넣지 않는다', () => {
    expect(notificationTarget({ type: 'task', related_id: 'x&tab=archive' })).toBe('/tasks?tab=today');
  });
});
