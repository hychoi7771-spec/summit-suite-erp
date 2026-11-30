import type { VoucherItem } from '@/components/expenses/ExpenseVoucherSheet';
import { normalizeAccountSubject } from '@/lib/accountSubjects';

export type ExpenseDocumentType = 'receipt' | 'quote' | 'bank_account' | 'other';

export interface ScannedExpenseDocument {
  document_type?: ExpenseDocumentType | null;
  title?: string | null;
  date?: string | null;
  category?: string | null;
  account_subject?: string | null;
  items?: Partial<VoucherItem>[] | null;
  bank_name?: string | null;
  bank_account_number?: string | null;
  bank_account_holder?: string | null;
}

export interface ExpenseVoucherFields {
  title: string;
  date: string;
  accountSubject: string;
  bankName: string;
  bankAccountNumber: string;
  bankAccountHolder: string;
}

export function expenseReceiptUrls(expense: { receipt_url?: string | null; receipt_urls?: string[] | null }): string[] {
  const urls = [
    ...(Array.isArray(expense.receipt_urls) ? expense.receipt_urls : []),
    expense.receipt_url,
  ];
  return [...new Set(urls.filter((url): url is string => typeof url === 'string' && url.trim().length > 0))];
}

export function scannedVoucherItems(document: ScannedExpenseDocument): VoucherItem[] {
  if (!Array.isArray(document.items)) return [];
  return document.items
    .filter(item => typeof item?.name === 'string' && item.name.trim().length > 0)
    .map(item => ({
      name: item.name!.trim(),
      amount: Math.max(0, Math.round(Number(item.amount) || 0)),
      note: item.note || '',
    }));
}

export function mergeScannedItems(existing: VoucherItem[], scanned: VoucherItem[]): VoucherItem[] {
  return [...existing.filter(item => item.name.trim()), ...scanned];
}

export function applyScannedVoucherFields(voucher: ExpenseVoucherFields, document: ScannedExpenseDocument): ExpenseVoucherFields {
  return {
    ...voucher,
    title: voucher.title || document.title || '',
    date: document.date && /^\d{4}-\d{2}-\d{2}$/.test(document.date) ? document.date : voucher.date,
    accountSubject: voucher.accountSubject || normalizeAccountSubject(document.account_subject),
    bankName: document.bank_name || voucher.bankName,
    bankAccountNumber: document.bank_account_number || voucher.bankAccountNumber,
    bankAccountHolder: document.bank_account_holder || voucher.bankAccountHolder,
  };
}
