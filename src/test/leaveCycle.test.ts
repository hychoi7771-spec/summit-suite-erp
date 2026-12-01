import { describe, it, expect } from 'vitest';
import { findActiveLeaveBalance, isMonthlyLeavePeriod, leaveExpiryNotice } from '@/lib/leaveCycle';

describe('monthly leave period', () => {
  it('송예은은 입사 첫 달 적립 전에도 월차 기준이다', () => {
    expect(isMonthlyLeavePeriod('2026-11-19', '2026-11-30')).toBe(true);
    expect(isMonthlyLeavePeriod('2026-11-19', '2027-11-18')).toBe(true);
    expect(isMonthlyLeavePeriod('2026-11-19', '2027-11-19')).toBe(false);
  });
});

describe('findActiveLeaveBalance', () => {
  it('12월 1일 이후 기존 직원(회사 회기)은 2027년 16일 새 회기를 선택한다', () => {
    const oldRow = { user_id: 'u1', year: 2026, total_days: 15, used_days: 12, fiscal_start: '2025-11-30', fiscal_end: '2026-12-01' };
    const newRow = { user_id: 'u1', year: 2027, total_days: 16, used_days: 0, fiscal_start: '2026-12-01', fiscal_end: '2027-12-01' };
    const picked = findActiveLeaveBalance([newRow, oldRow], [oldRow], 'u1', '2026-12-01');
    expect(picked?.year).toBe(2027);
    expect(picked?.total_days).toBe(16);
    expect(picked?.used_days).toBe(0);
  });
});

describe('leave expiry notice', () => {
  it('기존 직원은 11월에 소멸·16일 재생성 안내', () => {
    const n = leaveExpiryNotice({ cycle: 'company', fiscalEnd: '2026-12-01', today: '2026-11-19', remaining: 3 });
    expect(n).toContain('2026-11-30');
    expect(n).toContain('16일');
  });
  it('입사일 기준 직원은 마감 전 30일 이내에만 안내', () => {
    expect(leaveExpiryNotice({ cycle: 'hire_anniversary', fiscalEnd: '2027-03-04', today: '2026-11-19', remaining: 5 })).toBeNull();
    expect(leaveExpiryNotice({ cycle: 'hire_anniversary', fiscalEnd: '2027-03-04', today: '2027-02-10', remaining: 5 })).toContain('D-22');
  });
});
