import { describe, expect, it } from 'vitest';
import { applyScannedVoucherFields, expenseReceiptUrls, mergeScannedItems, scannedVoucherItems } from '@/lib/expenseDocuments';

describe('expense document attachments', () => {
  it('keeps every uploaded attachment in order', () => {
    expect(expenseReceiptUrls({ receipt_url: 'first.jpg', receipt_urls: ['first.jpg', 'quote.pdf', 'account.png'] }))
      .toEqual(['first.jpg', 'quote.pdf', 'account.png']);
  });

  it('keeps legacy single-receipt records readable', () => {
    expect(expenseReceiptUrls({ receipt_url: 'legacy.jpg', receipt_urls: [] })).toEqual(['legacy.jpg']);
  });

  it('appends quotation items without discarding entered items', () => {
    const scanned = scannedVoucherItems({ items: [{ name: '진열대', amount: 120000, note: '1개' }, { name: '', amount: 5000 }] });
    expect(mergeScannedItems([{ name: '기존 품목', amount: 10000, note: '' }], scanned)).toEqual([
      { name: '기존 품목', amount: 10000, note: '' },
      { name: '진열대', amount: 120000, note: '1개' },
    ]);
  });

  it('fills bank, account number and holder from an account copy', () => {
    const result = applyScannedVoucherFields(
      { title: '장비 구매', date: '2026-11-30', accountSubject: '', bankName: '', bankAccountNumber: '', bankAccountHolder: '' },
      { document_type: 'bank_account', bank_name: '국민은행', bank_account_number: '123-456-789', bank_account_holder: '홍길동' },
    );
    expect(result).toMatchObject({ bankName: '국민은행', bankAccountNumber: '123-456-789', bankAccountHolder: '홍길동' });
  });

  it('fills the detailed accounting subject without replacing a selected subject', () => {
    const empty = applyScannedVoucherFields(
      { title: '', date: '2026-11-30', accountSubject: '', bankName: '', bankAccountNumber: '', bankAccountHolder: '' },
      { document_type: 'quote', account_subject: '광고선전비' },
    );
    const selected = applyScannedVoucherFields(
      { title: '', date: '2026-11-30', accountSubject: '소모품비', bankName: '', bankAccountNumber: '', bankAccountHolder: '' },
      { document_type: 'quote', account_subject: '광고선전비' },
    );
    expect(empty.accountSubject).toBe('광고선전비');
    expect(selected.accountSubject).toBe('소모품비');
  });

  it('uses a quotation title only when the user has not entered one', () => {
    const result = applyScannedVoucherFields(
      { title: '직접 입력한 제목', date: '2026-11-30', accountSubject: '', bankName: '', bankAccountNumber: '', bankAccountHolder: '' },
      { document_type: 'quote', title: '견적서 자동 제목', date: '2026-11-29' },
    );
    expect(result.title).toBe('직접 입력한 제목');
    expect(result.date).toBe('2026-11-29');
  });
});
