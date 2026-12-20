import { describe, expect, it } from 'vitest';
import { shouldNotifyAdminsOnTaskCreate as rule } from '@/lib/taskNotifyRules';

const me = 'p-me';

describe('업무 등록 시 관리자 알림 규칙', () => {
  it('본인이 본인에게 등록한 보통·낮음 업무는 보내지 않는다', () => {
    expect(rule({ creatorId: me, assigneeId: me, priority: 'medium' })).toBe(false);
    expect(rule({ creatorId: me, assigneeId: me, priority: 'low' })).toBe(false);
  });
  it('긴급·높음은 본인 업무여도 보낸다', () => {
    expect(rule({ creatorId: me, assigneeId: me, priority: 'urgent' })).toBe(true);
    expect(rule({ creatorId: me, assigneeId: me, priority: 'high' })).toBe(true);
  });
  it('타인 배정은 보낸다', () => {
    expect(rule({ creatorId: me, assigneeId: 'p-other', priority: 'low' })).toBe(true);
  });
  it('예약 등록은 보낸다', () => {
    expect(rule({ creatorId: me, assigneeId: me, priority: 'medium', scheduled: true })).toBe(true);
  });
  it('디자인 의뢰는 보낸다', () => {
    expect(rule({ creatorId: me, assigneeId: me, priority: 'low', isDesignRequest: true })).toBe(true);
  });
  it('반복 템플릿으로 생성된 업무는 긴급이어도 보내지 않는다', () => {
    expect(rule({ creatorId: me, assigneeId: 'p-other', priority: 'urgent', fromTemplate: true })).toBe(false);
  });
});
