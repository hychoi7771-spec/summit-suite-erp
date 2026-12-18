import { describe, expect, it } from 'vitest';
import { expenseSettlementAmounts, expenseTaxInvoicePayload, expenseExportAmounts } from '@/lib/expenseTaxInvoice';
import { canConfirmTaxInvoice } from '@/lib/expensePermissions';

describe('업체 실비 정산', () => {
  it('공급가액에 부가세 10%를 더한다', () => {
    expect(expenseSettlementAmounts(100000, true)).toEqual({ supply: 100000, vat: 10000, amount: 110000 });
  });
  it('부가세의 원 미만을 절사한다', () => {
    expect(expenseSettlementAmounts(10009, true)).toEqual({ supply: 10009, vat: 1000, amount: 11009 });
  });
  it('옵션을 켜서 저장하면 발행요청과 별도 금액을 저장한다', () => {
    expect(expenseTaxInvoicePayload(10009, true)).toEqual({ amount: 11009, vat_invoice: true, supply_amount: 10009, vat_amount: 1000, tax_invoice_status: 'requested', tax_invoice_issued_at: null });
  });
  it('옵션을 끄면 금액과 발행정보를 초기화한다', () => {
    expect(expenseTaxInvoicePayload(10009, false)).toEqual({ amount: 10009, vat_invoice: false, supply_amount: null, vat_amount: null, tax_invoice_status: null, tax_invoice_issued_at: null });
  });
  it('발행완료된 청구를 수정해도 발행 상태와 확인 시각을 유지한다', () => {
    const issuedAt = '2026-12-07T00:00:00.000Z';
    expect(expenseTaxInvoicePayload(10009, true, { vat_invoice: true, tax_invoice_status: 'issued', tax_invoice_issued_at: issuedAt })).toEqual({ amount: 11009, vat_invoice: true, supply_amount: 10009, vat_amount: 1000, tax_invoice_status: 'issued', tax_invoice_issued_at: issuedAt });
  });
  it('세무 내역서는 저장된 공급가액과 부가세를 사용한다', () => {
    const expense = { amount: 11009, vat_invoice: true, supply_amount: 10009, vat_amount: 1000 };
    for (const mode of ['included', 'none'] as const) expect(expenseExportAmounts(expense, mode)).toEqual({ supply: 10009, vat: 1000, amount: 11009 });
  });
  it('기존 세무 내역서의 부가세 선택을 유지한다', () => {
    expect(expenseExportAmounts({ amount: 11000 }, 'included')).toEqual({ supply: 10000, vat: 1000, amount: 11000 });
    expect(expenseExportAmounts({ amount: 11000 }, 'none')).toEqual({ supply: 11000, vat: 0, amount: 11000 });
  });
  it('발행 확인은 관리자와 해당 지출을 올린 담당자에게만 표시한다', () => {
    expect(canConfirmTaxInvoice('ceo', 'a', 'x')).toBe(true);
    expect(canConfirmTaxInvoice('general_director', 'a', 'x')).toBe(true);
    expect(canConfirmTaxInvoice('staff', 'a', 'a')).toBe(true);
    for (const role of ['staff', 'md', 'designer', 'managing_director', 'deputy_gm', null]) expect(canConfirmTaxInvoice(role, 'a', 'b')).toBe(false);
    expect(canConfirmTaxInvoice('staff', null, undefined)).toBe(false);
  });
});
