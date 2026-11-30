import { describe, it, expect } from 'vitest';
import { canEditPendingRequest } from '@/lib/approvalPermissions';
import { canEditExpense } from '@/lib/expensePermissions';

describe('author editing before approval', () => {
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