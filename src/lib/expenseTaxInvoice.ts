export type TaxInvoiceStatus = 'requested' | 'issued' | null;

export function expenseSettlementAmounts(supply: number, enabled: boolean) {
  const vat = enabled ? Math.floor(supply * 0.1) : 0;
  return { supply, vat, amount: supply + vat };
}

export function expenseTaxInvoicePayload(supply: number, enabled: boolean) {
  const totals = expenseSettlementAmounts(supply, enabled);
  return {
    amount: totals.amount,
    vat_invoice: enabled,
    supply_amount: enabled ? totals.supply : null,
    vat_amount: enabled ? totals.vat : null,
    tax_invoice_status: enabled ? 'requested' as const : null,
    tax_invoice_issued_at: null,
  };
}

export function expenseExportAmounts(expense: { amount: number; vat_invoice?: boolean; supply_amount?: number | null; vat_amount?: number | null }, mode: 'included' | 'none') {
  if (expense.vat_invoice) {
    const supply = expense.supply_amount ?? 0;
    return { supply, vat: expense.vat_amount ?? 0, amount: expense.amount };
  }
  const supply = mode === 'included' ? Math.round(expense.amount / 1.1) : expense.amount;
  return { supply, vat: expense.amount - supply, amount: expense.amount };
}

export const taxInvoiceLabel = (status: string | null | undefined) =>
  status === 'issued' ? '세금계산서 발행완료' : status === 'requested' ? '세금계산서 발행요청' : '—';