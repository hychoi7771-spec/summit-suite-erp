import { describe, expect, it } from 'vitest';
import { expenseVoucherPosition } from '@/lib/expenseVoucherPosition';

describe('voucher position independent from account role', () => {
  it('uses the saved document position instead of the account role', () => {
    expect(expenseVoucherPosition('운영책임자', 'general_director')).toBe('운영책임자');
  });
  it('does not replace an intentionally empty saved position', () => {
    expect(expenseVoucherPosition('', 'general_director')).toBe('');
  });
  it('keeps the role fallback for legacy records with no position', () => {
    expect(expenseVoucherPosition(null, 'general_director')).toBe('이사');
    expect(expenseVoucherPosition(undefined, 'deputy_gm')).toBe('부장');
  });
});