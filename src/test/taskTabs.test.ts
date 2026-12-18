import { describe, expect, it } from 'vitest';
import { resolveTaskTab, TASK_TABS } from '@/lib/taskTabs';

describe('업무관리 기본 탭', () => {
  it('탭 지정이 없으면 간트로 진입한다', () => {
    expect(resolveTaskTab(new URLSearchParams())).toBe('gantt');
    expect(resolveTaskTab(new URLSearchParams('tab=unknown'))).toBe('gantt');
  });
  it('명시한 탭은 그대로 열린다', () => {
    for (const tab of TASK_TABS) {
      expect(resolveTaskTab(new URLSearchParams(`tab=${tab}&assignee=staff`))).toBe(tab);
    }
  });
  it('기존 담당자 링크는 보드로 열린다', () => {
    expect(resolveTaskTab(new URLSearchParams('assignee=staff'))).toBe('board');
  });
});