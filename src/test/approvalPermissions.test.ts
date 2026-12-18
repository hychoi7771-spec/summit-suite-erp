import { describe, it, expect } from 'vitest';
import { canEditPendingRequest, canEditLeaveRequest, canCancelLeaveRequest, canRejectLeaveRequest } from '@/lib/approvalPermissions';
import { canEditExpense } from '@/lib/expensePermissions';

describe('author editing before approval', () => {
  it('대표는 모든 직원의 대기·승인된 휴가를 반려한다', () => {
    expect(canRejectLeaveRequest('ceo', 'pending')).toBe(true);
    expect(canRejectLeaveRequest('ceo', 'approved')).toBe(true);
    expect(canRejectLeaveRequest('staff', 'approved')).toBe(false);
    expect(canRejectLeaveRequest('general_director', 'pending')).toBe(false);
    expect(canRejectLeaveRequest('ceo', 'cancelled')).toBe(false);
    expect(canRejectLeaveRequest('ceo', 'rejected')).toBe(false);
  });
  it('대표를 포함한 관리자는 승인 취소할 수 있고 일반 직원은 본인 대기 신청만 취소한다', () => {
    expect(canCancelLeaveRequest(true, 'staff', 'ceo', 'approved')).toBe(true);
    expect(canCancelLeaveRequest(true, 'ceo', 'ceo', 'approved')).toBe(true);
    expect(canCancelLeaveRequest(false, 'staff', 'staff', 'pending')).toBe(true);
    expect(canCancelLeaveRequest(false, 'staff', 'staff', 'approved')).toBe(false);
    expect(canCancelLeaveRequest(false, 'staff', 'other', 'pending')).toBe(false);
    expect(canCancelLeaveRequest(true, 'staff', 'ceo', 'cancelled')).toBe(false);
  });
  it('대표는 본인과 직원의 승인된 휴가를 수정할 수 있다', () => {
    expect(canEditLeaveRequest('ceo', 'ceo-profile', 'ceo-profile', 'approved')).toBe(true);
    expect(canEditLeaveRequest('ceo', 'staff-profile', 'ceo-profile', 'approved')).toBe(true);
    expect(canEditLeaveRequest('ceo', 'staff-profile', 'ceo-profile', 'pending')).toBe(true);
  });
  it('일반 직원은 본인 승인 대기 휴가만 수정한다', () => {
    expect(canEditLeaveRequest('staff', 'author', 'author', 'pending')).toBe(true);
    expect(canEditLeaveRequest('staff', 'author', 'author', 'approved')).toBe(false);
    expect(canEditLeaveRequest('staff', 'author', 'other', 'pending')).toBe(false);
  });
  it('대표도 취소·반려 내역이나 신원이 없는 상태에서는 수정하지 않는다', () => {
    for (const status of ['cancelled', 'rejected']) expect(canEditLeaveRequest('ceo', 'staff', 'ceo', status)).toBe(false);
    expect(canEditLeaveRequest('ceo', 'staff', undefined, 'approved')).toBe(false);
  });
  it.each(['document', 'expense', 'project', 'leave', 'trip'])('allows the author to edit a pending %s request', () => {
    expect(canEditPendingRequest('author', 'author', 'pending')).toBe(true);
    expect(canEditPendingRequest('author', 'someone-else', 'pending')).toBe(false);
  });
  it('allows ordinary staff to edit their own pending expense voucher', () => {
    expect(canEditExpense('staff', 'author', 'author', 'Pending')).toBe(true);
    expect(canEditExpense('staff', 'author', 'other', 'Pending')).toBe(false);
  });
  it.each(['approved', 'rejected', 'cancelled', 'Approved', 'Rejected', 'Reimbursed'])('denies author editing after pending status becomes %s', status => {
    expect(canEditPendingRequest('author', 'author', status)).toBe(false);
    expect(canEditExpense('staff', 'author', 'author', status)).toBe(false);
  });
  it('does not treat missing identities as ownership', () => {
    expect(canEditPendingRequest(undefined, undefined, 'pending')).toBe(false);
  });
  it('preserves existing administrator expense editing after approval', () => {
    expect(canEditExpense('general_director', 'other', 'admin', 'Approved')).toBe(true);
    expect(canEditExpense('ceo', 'other', 'admin', 'Reimbursed')).toBe(true);
  });
});