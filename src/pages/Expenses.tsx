import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter } from '@/components/ui/alert-dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { expenseSettlementAmounts, expenseTaxInvoicePayload, taxInvoiceLabel } from '@/lib/expenseTaxInvoice';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Clock, CheckCircle, DollarSign, Image, Receipt, Sparkles, Trash2, Pencil, Printer, Loader2, Paperclip, FileText, X } from 'lucide-react';
import { ExpenseVoucherSheet, printVoucher, type VoucherItem } from '@/components/expenses/ExpenseVoucherSheet';
import { ExpenseReceiptList } from '@/components/expenses/ExpenseReceiptList';
import { applyScannedVoucherFields, expenseReceiptUrls, mergeScannedItems, scannedVoucherItems } from '@/lib/expenseDocuments';
import { PageHeader } from '@/components/shared/PageHeader';
import { PageSkeleton } from '@/components/shared/PageSkeleton';
import { EmptyState } from '@/components/shared/EmptyState';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { openReceipt } from '@/lib/receiptUrl';
import { Constants } from '@/integrations/supabase/types';
import { notifyAdmins, notifyUser } from '@/lib/notifications';
import ExpenseExportDialog from '@/components/expenses/ExpenseExportDialog';
import { ExpenseVisibilityControl, expenseVisibilityPayload, type ExpenseVisibility } from '@/components/expenses/ExpenseVisibilityControl';
import { canManageExpenses, canEditExpense, canConfirmTaxInvoice } from '@/lib/expensePermissions';
import { expenseVoucherPosition } from '@/lib/expenseVoucherPosition';
import { ACCOUNT_SUBJECTS } from '@/lib/accountSubjects';
import { fileToScanPayloads } from '@/lib/pdfScan';

const formatKRW = (n: number) => `₩${n.toLocaleString('ko-KR')}`;
const TaxInvoiceBadge = ({ status }: { status: string | null }) => (
  <span className={`inline-block rounded px-2 py-0.5 text-xs ${status === 'issued' ? 'bg-success/10 text-success' : 'bg-warning/10 text-warning'}`}>{taxInvoiceLabel(status)}</span>
);
const categories = Constants.public.Enums.expense_category;
type PaymentMethodValue = 'personal' | 'personal_card' | 'corporate_card' | 'corporate' | 'card' | 'other';
const PAYMENT_METHODS: { value: PaymentMethodValue; label: string }[] = [
  { value: 'personal', label: '개인지출 (정산)' },
  { value: 'personal_card', label: '개인카드 (정산)' },
  { value: 'corporate_card', label: '법인카드 (기록용)' },
  { value: 'corporate', label: '법인계좌 (기록용)' },
  { value: 'other', label: '기타' },
];
// 법인 결제수단: 회사가 이미 지불 → 등록 시 자동 Approved, 정산 단계 없음
const CORPORATE_METHODS: PaymentMethodValue[] = ['corporate_card', 'corporate'];
// 정산이 필요한 결제수단: 본인이 먼저 지불 → 승인 후 Reimbursed
const REIMBURSABLE_METHODS: PaymentMethodValue[] = ['personal', 'personal_card', 'card'];
const paymentMethodLabel = (v: string) => PAYMENT_METHODS.find(p => p.value === v)?.label ?? (v === 'card' ? '카드결제' : v);

const emptyItems = (): VoucherItem[] => [{ name: '', amount: 0, note: '' }];
const todayKST = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });
const CATEGORY_KEYWORDS: [string, string[]][] = [
  ['출장', ['출장', '교통', '택시', '기차', 'ktx', '항공', '비행기', '숙박', '호텔', '주유', '톨게이트', '주차']],
  ['마케팅', ['광고', '마케팅', 'sns', '인스타', '배너', '인플루언서', '체험단', '프로모션', '행사', '팝업', '부스', '전시', '촬영', '콘텐츠']],
  ['샘플링', ['샘플', '샘플링', '시제품', '목업', '테스트제품', '시험생산', '원료', '부자재', '용기', '포장재']],
  ['장비', ['장비', '기기', '노트북', '모니터', '키보드', '마우스', '의자', '책상', '프린터', '소프트웨어', '라이선스', '구독']],
];
const classifyExpenseCategory = (text: string): string | null => {
  const t = text.toLowerCase();
  if (!t.trim()) return null;
  for (const [cat, words] of CATEGORY_KEYWORDS) if (words.some(w => t.includes(w))) return cat;
  return null;
};

export default function Expenses() {
  const { user, profile, userRole } = useAuth();
  const { toast } = useToast();
  const [expenses, setExpenses] = useState<any[]>([]);
  const [profiles, setProfiles] = useState<any[]>([]);
  const [approvedApprovals, setApprovedApprovals] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<any | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [receiptFiles, setReceiptFiles] = useState<File[]>([]);
  const [existingReceiptUrls, setExistingReceiptUrls] = useState<string[]>([]);
  const [selectedExpense, setSelectedExpense] = useState<any | null>(null);
  const [visibility, setVisibility] = useState<ExpenseVisibility>({ is_confidential: false, allowed_viewer_ids: [] });
  const [detailVisibility, setDetailVisibility] = useState<ExpenseVisibility>({ is_confidential: false, allowed_viewer_ids: [] });
  const [savingVisibility, setSavingVisibility] = useState(false);
  const [vatInvoice, setVatInvoice] = useState(false);
  const [confirmingInvoice, setConfirmingInvoice] = useState(false);
  const [form, setForm] = useState({ amount: '', category: '' as string, description: '', payment_method: 'personal' as PaymentMethodValue });
  const [voucher, setVoucher] = useState({ title: '', department: '', position: expenseVoucherPosition(null, userRole), date: todayKST(), accountSubject: '', bankName: '', bankAccountNumber: '', bankAccountHolder: '' });
  const [items, setItems] = useState<VoucherItem[]>(emptyItems());
  const [scanning, setScanning] = useState(false);
  const [submitterRoles, setSubmitterRoles] = useState<Record<string, string>>({});
  const detailSheetRef = useRef<HTMLDivElement>(null);
  const categoryTouched = useRef(false);
  const autoClassify = (text: string) => {
    if (categoryTouched.current) return;
    const cat = classifyExpenseCategory(text);
    if (cat) setForm(f => (f.category === cat ? f : { ...f, category: cat }));
  };
  const validItems = items.filter(i => i.name.trim() && Number(i.amount) > 0);
  const itemsTotal = validItems.reduce((s, i) => s + (Number(i.amount) || 0), 0);
  const settlement = expenseSettlementAmounts(itemsTotal, vatInvoice);
  const updateItem = (idx: number, patch: Partial<VoucherItem>) => setItems(list => list.map((it, i) => i === idx ? { ...it, ...patch } : it));

  const handleReceiptChange = async (fileList: FileList | null) => {
    const selected = Array.from(fileList || []).filter(file => file.type.startsWith('image/') || file.type === 'application/pdf');
    const unique = selected.filter((file, index) => selected.findIndex(other => other.name === file.name && other.size === file.size && other.lastModified === file.lastModified) === index);
    if (unique.length === 0) {
      if (fileList?.length) toast({ title: '이미지 또는 PDF 파일을 선택해주세요', variant: 'destructive' });
      return;
    }
    setReceiptFiles(previous => [
      ...previous,
      ...unique.filter(file => !previous.some(other => other.name === file.name && other.size === file.size && other.lastModified === file.lastModified)),
    ]);

    setScanning(true);
    let scannedCount = 0;
    for (const file of unique) {
      try {
        const payloads = await fileToScanPayloads(file);
        for (const payload of payloads) {
          const { data, error } = await supabase.functions.invoke('scan-receipt', { body: payload });
          if (error || data?.error) throw new Error(data?.error || '문서를 읽지 못했어요. 직접 입력해주세요.');
          const scanned = scannedVoucherItems(data);
          if (scanned.length) setItems(previous => mergeScannedItems(previous, scanned));
          setVoucher(previous => ({ ...previous, ...applyScannedVoucherFields(previous, data) }));
          if (data.category) {
            setForm(previous => {
              if (categoryTouched.current || previous.category) return previous;
              categoryTouched.current = true;
              return { ...previous, category: data.category };
            });
          }
        }
        scannedCount++;
      } catch (e: any) {
        toast({ title: `${file.name} 자동 입력 실패`, description: e.message, variant: 'destructive' });
      }
    }
    setScanning(false);
    if (scannedCount > 0) {
      toast({ title: '문서 내용을 자동으로 채웠어요', description: `${scannedCount}개 파일의 계정과목·품목·금액·계좌정보를 확인해주세요.` });
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    const [expRes, profRes, roleRes, apprRes] = await Promise.all([
      supabase.from('expenses').select('*').order('date', { ascending: false }),
      supabase.from('profiles').select('id, user_id, name, name_kr, avatar'),
      supabase.from('user_roles').select('user_id, role'),
      supabase
        .from('approvals')
        .select('id, title, type, subcategory, status, requester_id, approved_at, created_at, content')
        .eq('status', 'approved')
        .in('subcategory', ['purchase_request', 'contract_request', 'business_trip', 'event_proposal'])
        .order('approved_at', { ascending: false }),
    ]);
    setExpenses(expRes.data || []);
    setProfiles(profRes.data || []);
    const byUser: Record<string, string> = {};
    (roleRes.data || []).forEach((r: any) => { byUser[r.user_id] = r.role; });
    const byProfile: Record<string, string> = {};
    (profRes.data || []).forEach((p: any) => { if (byUser[p.user_id]) byProfile[p.id] = byUser[p.user_id]; });
    setSubmitterRoles(byProfile);
    setApprovedApprovals(apprRes.data || []);
    setLoading(false);
  };


  const getProfile = (id: string) => profiles.find(p => p.id === id);

  const selectExpense = (expense: any) => {
    setSelectedExpense(expense);
    setDetailVisibility({ is_confidential: expense.is_confidential ?? false, allowed_viewer_ids: expense.allowed_viewer_ids ?? [] });
  };

  const resetForm = () => {
    setEditingExpense(null);
    setVatInvoice(false);
    setForm({ amount: '', category: '', description: '', payment_method: 'personal' });
    categoryTouched.current = false;
    setVoucher({ title: '', department: '', position: expenseVoucherPosition(null, userRole), date: todayKST(), accountSubject: '', bankName: '', bankAccountNumber: '', bankAccountHolder: '' });
    setItems(emptyItems());
    setReceiptFiles([]);
    setExistingReceiptUrls([]);
    setVisibility({ is_confidential: false, allowed_viewer_ids: [] });
  };

  const startEditing = (expense: any) => {
    if (!canEditExpense(userRole, expense.submitted_by, profile?.id, expense.status)) return;
    setSelectedExpense(null);
    setEditingExpense(expense);
    setVatInvoice(expense.vat_invoice ?? false);
    setForm({ amount: String(expense.amount), category: expense.category, description: (() => { const its = Array.isArray(expense.items) ? expense.items : []; const auto = its.filter((i: VoucherItem) => i.name?.trim() && Number(i.amount) > 0).map((i: VoucherItem) => `${i.name} ${Number(i.amount).toLocaleString('ko-KR')}원`).join('\n'); return its.length && expense.description === auto ? '' : (expense.description || ''); })(), payment_method: expense.payment_method || 'personal' });
    categoryTouched.current = true;
    setVoucher({ title: expense.title || expense.description?.split('\n')[0] || '경비', department: expense.department || '', position: expenseVoucherPosition(expense.position, submitterRoles[expense.submitted_by]), date: expense.date, accountSubject: expense.account_subject || '', bankName: expense.bank_name || '', bankAccountNumber: expense.bank_account_number || '', bankAccountHolder: expense.bank_account_holder || '' });
    setItems(Array.isArray(expense.items) && expense.items.length ? expense.items.map((item: VoucherItem) => ({ ...item })) : [{ name: expense.description || expense.title || '경비', amount: expense.vat_invoice ? expense.supply_amount ?? 0 : expense.amount, note: '' }]);
    setReceiptFiles([]);
    setExistingReceiptUrls(expenseReceiptUrls(expense));
    setVisibility({ is_confidential: expense.is_confidential ?? false, allowed_viewer_ids: expense.allowed_viewer_ids ?? [] });
    setDialogOpen(true);
  };

  const deleteExpense = async () => {
    if (!deleteTarget || !canManageExpenses(userRole)) return;
    setDeleting(true);
    const { data, error } = await supabase.from('expenses').delete().eq('id', deleteTarget.id).select('id').single();
    setDeleting(false);
    if (error || !data) {
      toast({ title: '지출 삭제 실패', description: error?.message || '삭제 권한을 확인해주세요.', variant: 'destructive' });
      return;
    }
    if (selectedExpense?.id === deleteTarget.id) setSelectedExpense(null);
    setDeleteTarget(null);
    toast({ title: '지출 내역이 삭제되었습니다' });
    await fetchData();
  };

  const saveVisibility = async () => {
    if (!selectedExpense) return;
    setSavingVisibility(true);
    const payload = expenseVisibilityPayload(detailVisibility);
    const { data, error } = await supabase.from('expenses').update(payload).eq('id', selectedExpense.id).select('*').single();
    setSavingVisibility(false);
    if (error) {
      toast({ title: '열람 권한 변경 실패', description: error.message, variant: 'destructive' });
      return;
    }
    selectExpense(data);
    toast({ title: '열람 권한이 저장되었습니다' });
    await fetchData();
  };

  const handleSubmit = async () => {
    if (!profile || !user) return;
    if (editingExpense && !canEditExpense(userRole, editingExpense.submitted_by, profile.id, editingExpense.status)) return;
    if (!voucher.title.trim() || !voucher.date || !form.category || validItems.length === 0) return;
    setSubmitting(true);

    const receiptUrls = [...existingReceiptUrls];
    const uploadedPaths: string[] = [];

    for (const file of receiptFiles) {
      const ext = (file.name.split('.').pop() || 'bin').replace(/[^a-zA-Z0-9]/g, '').slice(0, 8) || 'bin';
      const path = `expenses/${user.id}/${Date.now()}-${crypto.randomUUID()}.${ext}`;
      const { data, error } = await supabase.storage.from('receipts').upload(path, file);
      if (error) {
        if (uploadedPaths.length) await supabase.storage.from('receipts').remove(uploadedPaths);
        toast({ title: '첨부파일 업로드 실패', description: `${file.name}: ${error.message}`, variant: 'destructive' });
        setSubmitting(false);
        return;
      }
      // 비공개 버킷: 공개 URL 대신 경로만 저장하고, 열람 시 서명 URL을 발급합니다.
      uploadedPaths.push(data.path);
      receiptUrls.push(data.path);
    }

    const isCeo = userRole === 'ceo';
    // 대표 등록만 즉시 Approved (전결). 법인 결제수단도 대표 결재 필요.
    const autoApproved = isCeo;

    const payload = {
      ...expenseTaxInvoicePayload(itemsTotal, vatInvoice, editingExpense ?? undefined),
      category: form.category as any,
      account_subject: voucher.accountSubject || null,
      description: form.description || validItems.map(i => `${i.name} ${Number(i.amount).toLocaleString('ko-KR')}원`).join('\n'),
      title: voucher.title,
      department: voucher.department || null,
      position: voucher.position.trim(),
      items: validItems as any,
      date: voucher.date,
      ...expenseVisibilityPayload(visibility),
      receipt_url: receiptUrls[0] || null,
      receipt_urls: receiptUrls,
      bank_name: voucher.bankName.trim() || null,
      bank_account_number: voucher.bankAccountNumber.trim() || null,
      bank_account_holder: voucher.bankAccountHolder.trim() || null,
      payment_method: form.payment_method as any,
    };
    const { error } = editingExpense
      ? await supabase.from('expenses').update(payload).eq('id', editingExpense.id).select('id').single()
      : await supabase.from('expenses').insert({ ...payload, submitted_by: profile.id, status: (autoApproved ? 'Approved' : 'Pending') as any });

    if (error) {
      if (uploadedPaths.length) await supabase.storage.from('receipts').remove(uploadedPaths);
      toast({ title: editingExpense ? '지출 수정 실패' : '경비 등록 실패', description: error.message, variant: 'destructive' });
    } else {
      if (editingExpense) {
        toast({ title: '지출 내역이 수정되었습니다' });
      } else if (isCeo) {
        toast({ title: '전결 완료', description: '대표 권한으로 즉시 승인되었습니다.' });
      } else {
        await notifyAdmins(
          '새 경비 청구',
          `${profile.name_kr}님이 ${formatKRW(settlement.amount)} 경비를 청구했습니다. (${form.category} / ${paymentMethodLabel(form.payment_method)})${vatInvoice ? ' (세금계산서 발행요청 · VAT 포함)' : ''}`,
          'expense'
        );
        toast({ title: '경비 등록 완료', description: '대표 승인 대기 중입니다.' });
      }
      setDialogOpen(false);
      resetForm();
      fetchData();
    }
    setSubmitting(false);
  };

  const handleStatusChange = async (expenseId: string, newStatus: string) => {
    const { error } = await supabase.from('expenses').update({ status: newStatus as any }).eq('id', expenseId);
    if (!error) {
      const expense = expenses.find(e => e.id === expenseId);
      if (expense) {
        const statusLabels: Record<string, string> = {
          Approved: '승인', Rejected: '반려', Reimbursed: '정산 완료',
        };
        await notifyUser(
          expense.submitted_by,
          `경비 ${statusLabels[newStatus] || newStatus}`,
          `${formatKRW(expense.amount)} (${expense.category}) 경비가 ${statusLabels[newStatus]}되었습니다.`,
          'expense',
          expenseId
        );
      }
      toast({ title: '상태 변경 완료' });
      fetchData();
    }
  };

  const isAdmin = canManageExpenses(userRole);

  const confirmTaxInvoice = async () => {
    if (!selectedExpense || !canConfirmTaxInvoice(userRole, selectedExpense.submitted_by, profile?.id) || !selectedExpense.vat_invoice || selectedExpense.tax_invoice_status !== 'requested' || confirmingInvoice) return;
    setConfirmingInvoice(true);
    try {
      const { data, error } = await supabase.from('expenses')
        .update({ tax_invoice_status: 'issued', tax_invoice_issued_at: new Date().toISOString() })
        .eq('id', selectedExpense.id).eq('vat_invoice', true).eq('tax_invoice_status', 'requested')
        .select('*').single();
      if (error || !data) {
        toast({ title: '발행 확인 실패', description: error?.message || '현재 발행 상태를 확인해주세요.', variant: 'destructive' });
        return;
      }
      selectExpense(data);
      if (data.submitted_by !== profile?.id) await notifyUser(data.submitted_by, '세금계산서 발행완료', `${data.title || '경비'} · ${formatKRW(data.amount)} 세금계산서 발행을 확인했습니다.`, 'expense', data.id);
      toast({ title: '세금계산서 발행을 확인했습니다' });
      await fetchData();
    } finally {
      setConfirmingInvoice(false);
    }
  };

  const pendingTotal = expenses.filter(e => e.status === 'Pending').reduce((a, b) => a + b.amount, 0);
  const approvedTotal = expenses.filter(e => e.status === 'Approved').reduce((a, b) => a + b.amount, 0);
  const reimbursedTotal = expenses.filter(e => e.status === 'Reimbursed').reduce((a, b) => a + b.amount, 0);

  const summaryCards = [
    { label: '대기 중', value: formatKRW(pendingTotal), icon: Clock, count: expenses.filter(e => e.status === 'Pending').length },
    { label: '승인됨', value: formatKRW(approvedTotal), icon: CheckCircle, count: expenses.filter(e => e.status === 'Approved').length },
    { label: '정산 완료', value: formatKRW(reimbursedTotal), icon: DollarSign, count: expenses.filter(e => e.status === 'Reimbursed').length },
  ];

  if (loading) {
    return <PageSkeleton variant="dashboard" />;
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        icon={Receipt}
        title="지출 통합 관리"
        description="경비 청구 및 승인된 구매·계약·출장·행사 품의 통합 현황"
        tone="amber"
        actions={
          <div className="flex flex-wrap gap-2">
          <ExpenseExportDialog expenses={expenses} profiles={profiles} />
          <Dialog open={dialogOpen} onOpenChange={open => { if (submitting || scanning) return; setDialogOpen(open); if (!open) resetForm(); }}>
            <DialogTrigger asChild>
              <Button className="gap-2 shrink-0" onClick={resetForm}>
                <Plus className="h-4 w-4" />
                새 경비 청구
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-6xl max-h-[92vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>{editingExpense ? '지출 내역 수정 · 지출결의서' : '새 경비 청구 · 지출결의서'}</DialogTitle>
              </DialogHeader>
              <div className="grid lg:grid-cols-[minmax(0,420px)_1fr] gap-6 mt-2">
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label>증빙 파일 (영수증 · 견적서 · 결제계좌 사본)</Label>
                    <p className="text-xs text-muted-foreground">여러 파일을 선택하면 문서 종류에 따라 계정과목·품목·금액·계좌정보를 자동으로 채웁니다.</p>
                    <div className="border-2 border-dashed border-border rounded-lg p-4 text-center">
                      <input type="file" multiple accept="image/*,.pdf" className="hidden" id="receipt-upload" disabled={scanning || submitting} onChange={e => { void handleReceiptChange(e.target.files); e.currentTarget.value = ''; }} />
                      <label htmlFor="receipt-upload" className={scanning || submitting ? 'cursor-wait' : 'cursor-pointer'}>
                        {scanning ? (
                          <div className="flex items-center justify-center gap-2 text-sm"><Loader2 className="h-4 w-4 animate-spin" />문서를 순서대로 읽는 중...</div>
                        ) : (
                          <div className="flex flex-col items-center gap-1">
                            <Sparkles className="h-6 w-6 text-primary" />
                            <span className="text-sm">클릭하여 파일 추가</span>
                            <span className="text-xs text-muted-foreground">이미지 또는 PDF · 여러 파일 선택 가능</span>
                          </div>
                        )}
                      </label>
                    </div>
                    {existingReceiptUrls.length > 0 && (
                      <div className="space-y-1.5">
                        <p className="text-xs font-medium text-muted-foreground">기존 첨부 {existingReceiptUrls.length}개</p>
                        {existingReceiptUrls.map((url, index) => (
                          <div key={url} className="flex items-center gap-2 rounded-md border px-2 py-1.5 text-xs">
                            <FileText className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                            <Button type="button" variant="link" className="h-auto min-w-0 flex-1 justify-start p-0 text-xs" onClick={() => openReceipt(url)}>기존 첨부 {index + 1}</Button>
                            <Button type="button" variant="ghost" size="icon" className="h-7 w-7 shrink-0" aria-label={`기존 첨부 ${index + 1} 제거`} onClick={() => setExistingReceiptUrls(urls => urls.filter(item => item !== url))}><X className="h-3.5 w-3.5" /></Button>
                          </div>
                        ))}
                      </div>
                    )}
                    {receiptFiles.length > 0 && (
                      <div className="space-y-1.5">
                        <p className="text-xs font-medium text-muted-foreground">새 첨부 {receiptFiles.length}개</p>
                        {receiptFiles.map((file, index) => (
                          <div key={`${file.name}-${file.lastModified}-${file.size}`} className="flex items-center gap-2 rounded-md border px-2 py-1.5 text-xs">
                            <Image className="h-3.5 w-3.5 shrink-0 text-success" />
                            <span className="min-w-0 flex-1 truncate" title={file.name}>{file.name}</span>
                            <Button type="button" variant="ghost" size="icon" className="h-7 w-7 shrink-0" aria-label={`${file.name} 제거`} disabled={scanning} onClick={() => setReceiptFiles(files => files.filter((_, fileIndex) => fileIndex !== index))}><X className="h-3.5 w-3.5" /></Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label>제목</Label>
                    <Input placeholder="예) 매장 진열소품 구매" value={voucher.title} onChange={e => { setVoucher(v => ({ ...v, title: e.target.value })); autoClassify(e.target.value); }} />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label>부서</Label>
                      <Input placeholder="예) 영업" value={voucher.department} onChange={e => setVoucher(v => ({ ...v, department: e.target.value }))} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="voucher-position">직책</Label>
                      <Input id="voucher-position" placeholder="예) 이사, 부장" value={voucher.position} onChange={e => setVoucher(v => ({ ...v, position: e.target.value }))} />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <div className="space-y-2">
                      <Label>청구일</Label>
                      <Input type="date" value={voucher.date} onChange={e => setVoucher(v => ({ ...v, date: e.target.value }))} />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="expense-account-subject">계정과목</Label>
                    <Select value={voucher.accountSubject} onValueChange={value => setVoucher(previous => ({ ...previous, accountSubject: value }))}>
                      <SelectTrigger id="expense-account-subject"><SelectValue placeholder="문서 인식 또는 직접 선택" /></SelectTrigger>
                      <SelectContent>{ACCOUNT_SUBJECTS.map(subject => <SelectItem key={subject} value={subject}>{subject}</SelectItem>)}</SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground">영수증·견적서의 지출 목적에 맞춰 자동 추천되며, 직접 변경할 수 있습니다.</p>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label>분류</Label>
                      <Select value={form.category} onValueChange={v => { categoryTouched.current = true; setForm(f => ({ ...f, category: v })); }}>
                        <SelectTrigger><SelectValue placeholder="분류 선택" /></SelectTrigger>
                        <SelectContent>{categories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>결제수단</Label>
                      <Select value={form.payment_method} onValueChange={v => setForm(f => ({ ...f, payment_method: v as any }))}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>{PAYMENT_METHODS.map(p => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <Checkbox id="expense-vat-invoice" checked={vatInvoice} onCheckedChange={value => setVatInvoice(value === true)} disabled={submitting} className="mt-0.5" />
                    <Label htmlFor="expense-vat-invoice" className="text-sm leading-relaxed cursor-pointer">업체 실비 정산 · 세금계산서 발행 (부가세 10% 자동 추가)</Label>
                  </div>
                  <div className="space-y-2">
                    <Label>결제계좌 (계좌 사본에서 자동 입력)</Label>
                    <div className="grid gap-2 sm:grid-cols-3">
                      <Input aria-label="은행명" placeholder="은행명" value={voucher.bankName} onChange={e => setVoucher(v => ({ ...v, bankName: e.target.value }))} />
                      <Input aria-label="계좌번호" placeholder="계좌번호" value={voucher.bankAccountNumber} onChange={e => setVoucher(v => ({ ...v, bankAccountNumber: e.target.value }))} />
                      <Input aria-label="예금주" placeholder="예금주" value={voucher.bankAccountHolder} onChange={e => setVoucher(v => ({ ...v, bankAccountHolder: e.target.value }))} />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>내역 (적요 · 금액 · 비고)</Label>
                    <div className="space-y-2">
                      {items.map((it, idx) => (
                        <div key={idx} className="grid grid-cols-[1fr_100px_80px_32px] gap-1.5">
                          <Input placeholder="적요" value={it.name} onChange={e => { updateItem(idx, { name: e.target.value }); autoClassify(e.target.value); }} />
                          <Input type="number" placeholder="금액" value={it.amount || ''} onChange={e => updateItem(idx, { amount: parseInt(e.target.value) || 0 })} />
                          <Input placeholder="비고" value={it.note || ''} onChange={e => updateItem(idx, { note: e.target.value })} />
                          <Button type="button" variant="ghost" size="icon" onClick={() => setItems(l => l.length > 1 ? l.filter((_, i) => i !== idx) : emptyItems())}><Trash2 className="h-4 w-4" /></Button>
                        </div>
                      ))}
                      <Button type="button" variant="outline" size="sm" className="gap-1" onClick={() => setItems(l => [...l, { name: '', amount: 0, note: '' }])}><Plus className="h-3.5 w-3.5" />항목 추가</Button>
                    </div>
                    {vatInvoice ? (
                      <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 text-sm tabular-nums">
                        <dt className="text-muted-foreground">공급가액</dt><dd className="text-right">{formatKRW(settlement.supply)}</dd>
                        <dt className="text-muted-foreground">부가세(10%)</dt><dd className="text-right">{formatKRW(settlement.vat)}</dd>
                        <dt className="font-semibold">입금액 합계</dt><dd className="text-right font-semibold">{formatKRW(settlement.amount)}</dd>
                      </dl>
                    ) : <p className="text-sm font-semibold text-right">합계 {formatKRW(itemsTotal)}</p>}
                  </div>
                  <div className="space-y-2">
                    <Label>설명</Label>
                    <Input aria-label="지출 설명" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
                  </div>
                  <Button onClick={handleSubmit} disabled={submitting || scanning || !voucher.title.trim() || validItems.length === 0 || !form.category} className="w-full">
                    {submitting ? '저장 중...' : editingExpense ? '수정 내용 저장' : '지출결의서 제출'}
                  </Button>
                  <ExpenseVisibilityControl value={visibility} onChange={setVisibility} profiles={profiles} submitterId={editingExpense?.submitted_by || profile?.id} disabled={submitting} />
                </div>
                <div className="rounded-xl border bg-muted/30 p-2 overflow-x-auto">
                  <p className="text-xs text-muted-foreground px-2 pb-2">미리보기 · A4 실제 사이즈 · 입력하는 대로 서식이 채워집니다</p>
                  <ExpenseVoucherSheet title={voucher.title} name={editingExpense ? getProfile(editingExpense.submitted_by)?.name_kr || '' : profile?.name_kr || ''} department={voucher.department} position={voucher.position} accountSubject={voucher.accountSubject} items={validItems} date={voucher.date} bankName={voucher.bankName} bankAccountNumber={voucher.bankAccountNumber} bankAccountHolder={voucher.bankAccountHolder} vatInvoice={vatInvoice} supplyAmount={settlement.supply} vatAmount={settlement.vat} taxInvoiceStatus="requested" />
                </div>
              </div>
          </DialogContent>
        </Dialog>
          </div>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {summaryCards.map(card => (
          <Card key={card.label} className="stat-card">
            <CardContent className="p-0">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-muted-foreground uppercase">{card.label}</p>
                  <p className="text-xl font-bold mt-1">{card.value}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{card.count}건 청구</p>
                </div>
                <div className="p-2.5 rounded-lg bg-muted">
                  <card.icon className="h-5 w-5 text-muted-foreground" />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">전체 경비 청구 내역</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>날짜</TableHead>
                  <TableHead>제목</TableHead>
                  <TableHead>내역</TableHead>
                  <TableHead>분류</TableHead>
                  <TableHead>결제수단</TableHead>
                  <TableHead>청구자</TableHead>
                  <TableHead className="text-right">금액</TableHead>
                  <TableHead>첨부</TableHead>
                  <TableHead>상태</TableHead>
                  <TableHead>액션</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {expenses.map(expense => {
                  const submitter = getProfile(expense.submitted_by);
                  const receiptUrls = expenseReceiptUrls(expense);
                  return (
                    <TableRow
                      key={expense.id}
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => selectExpense(expense)}
                    >
                      <TableCell className="text-sm">{expense.date}</TableCell>
                      <TableCell className="text-sm font-medium max-w-[200px]">
                        <Button variant="link" className="p-0 h-auto max-w-full text-foreground whitespace-normal text-left" onClick={e => { e.stopPropagation(); selectExpense(expense); }}><span className="break-words">{expense.title?.trim() || '—'}</span></Button>
                      </TableCell>
                      <TableCell className="text-sm font-medium max-w-[200px]">
                        <Button variant="link" className="p-0 h-auto max-w-full text-foreground" onClick={e => { e.stopPropagation(); selectExpense(expense); }}><span className="truncate">{expense.description}</span></Button>
                        {expense.is_confidential && <div className="text-xs text-warning mt-1">대외비 · 열람 제한</div>}
                      </TableCell>
                      <TableCell>
                        <span className="text-xs bg-muted text-muted-foreground px-2 py-0.5 rounded">{expense.category}</span>
                        {expense.account_subject && <div className="mt-1 text-xs text-muted-foreground">{expense.account_subject}</div>}
                      </TableCell>
                      <TableCell>
                        <span className={`text-xs px-2 py-0.5 rounded ${
                          expense.payment_method === 'personal_card' || expense.payment_method === 'card' ? 'bg-info/10 text-info'
                          : expense.payment_method === 'corporate_card' ? 'bg-warning/10 text-warning'
                          : expense.payment_method === 'corporate' ? 'bg-success/10 text-success'
                          : 'bg-muted text-muted-foreground'
                        }`}>
                          {paymentMethodLabel(expense.payment_method || 'personal')}
                        </span>
                      </TableCell>
                      <TableCell>
                        {submitter && (
                          <div className="flex items-center gap-1.5">
                            <Avatar className="h-5 w-5 bg-primary">
                              <AvatarFallback className="bg-primary text-primary-foreground text-[9px]">{submitter.avatar}</AvatarFallback>
                            </Avatar>
                            <span className="text-xs">{submitter.name_kr}</span>
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-right text-sm font-medium">
                        {formatKRW(expense.amount)}
                        {expense.vat_invoice && <div className="mt-1 text-xs font-normal text-muted-foreground whitespace-nowrap">공급가 {formatKRW(expense.supply_amount ?? 0)} + VAT {formatKRW(expense.vat_amount ?? 0)}</div>}
                      </TableCell>
                      <TableCell>
                        {receiptUrls.length > 0 ? (
                          <Button variant="link" onClick={(e) => { e.stopPropagation(); selectExpense(expense); }} className="h-auto p-0 text-xs text-info flex items-center gap-1">
                            <Paperclip className="h-3 w-3" /> {receiptUrls.length}개 보기
                          </Button>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell><div className="flex flex-wrap gap-1"><StatusBadge status={expense.status} />{expense.vat_invoice && <TaxInvoiceBadge status={expense.tax_invoice_status} />}</div></TableCell>
                        <TableCell onClick={(e) => e.stopPropagation()}>
                          <div className="flex gap-1 mb-1">
                            {canEditExpense(userRole, expense.submitted_by, profile?.id, expense.status) && <Button size="icon" variant="ghost" aria-label="지출 수정" title="수정" onClick={() => startEditing(expense)}><Pencil className="h-4 w-4" /></Button>}
                            {isAdmin && <Button size="icon" variant="ghost" aria-label="지출 삭제" title="삭제" className="text-destructive" onClick={() => setDeleteTarget(expense)}><Trash2 className="h-4 w-4" /></Button>}
                          </div>
                          {isAdmin && expense.status === 'Pending' && (
                            <div className="flex gap-1">
                              <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => handleStatusChange(expense.id, 'Approved')}>승인</Button>
                              <Button size="sm" variant="outline" className="h-7 text-xs text-destructive" onClick={() => handleStatusChange(expense.id, 'Rejected')}>반려</Button>
                            </div>
                          )}
                          {isAdmin && expense.status === 'Approved' && REIMBURSABLE_METHODS.includes(expense.payment_method as PaymentMethodValue) && (
                            <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => handleStatusChange(expense.id, 'Reimbursed')}>정산</Button>
                          )}
                          {isAdmin && expense.status === 'Approved' && CORPORATE_METHODS.includes(expense.payment_method as PaymentMethodValue) && (
                            <Button size="sm" variant="outline" className="h-7 text-xs text-destructive" onClick={() => handleStatusChange(expense.id, 'Rejected')}>반려</Button>
                          )}
                        </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">결재 승인 지출 품의 (구매·계약·출장·행사)</CardTitle>
          <p className="text-xs text-muted-foreground mt-1">전자결재로 승인 완료된 지출성 품의 — 실집행 시 별도 경비 등록이 필요할 수 있습니다.</p>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>승인일</TableHead>
                  <TableHead>구분</TableHead>
                  <TableHead>제목</TableHead>
                  <TableHead>기안자</TableHead>
                  <TableHead>상태</TableHead>
                  <TableHead>상세</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {approvedApprovals.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center text-sm text-muted-foreground py-6">
                      승인된 지출성 품의가 없습니다.
                    </TableCell>
                  </TableRow>
                )}
                {approvedApprovals.map(a => {
                  const requester = getProfile(a.requester_id);
                  const subLabel: Record<string, string> = {
                    purchase_request: '구매 품의',
                    contract_request: '계약 품의',
                    business_trip: '출장 품의',
                    event_proposal: '행사안 품의',
                  };
                  return (
                    <TableRow key={a.id}>
                      <TableCell className="text-sm">{a.approved_at ? new Date(a.approved_at).toLocaleDateString('ko-KR') : '—'}</TableCell>
                      <TableCell>
                        <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded">{subLabel[a.subcategory] || a.subcategory}</span>
                      </TableCell>
                      <TableCell className="text-sm font-medium max-w-[260px] truncate">{a.title}</TableCell>
                      <TableCell>
                        {requester && (
                          <div className="flex items-center gap-1.5">
                            <Avatar className="h-5 w-5 bg-primary">
                              <AvatarFallback className="bg-primary text-primary-foreground text-[9px]">{requester.avatar}</AvatarFallback>
                            </Avatar>
                            <span className="text-xs">{requester.name_kr}</span>
                          </div>
                        )}
                      </TableCell>
                      <TableCell><StatusBadge status="Approved" /></TableCell>
                      <TableCell>
                        <Link to={`/approvals?category=${a.subcategory}`} className="text-xs text-info hover:underline">결재함 열기</Link>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={!!selectedExpense} onOpenChange={(o) => !o && setSelectedExpense(null)}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-4xl max-h-[92vh] overflow-y-auto overflow-x-hidden">
          <DialogHeader>
            <DialogTitle>경비 청구 상세</DialogTitle>
          </DialogHeader>
          {selectedExpense && (() => {
            const submitter = getProfile(selectedExpense.submitted_by);
            const receiptUrls = expenseReceiptUrls(selectedExpense);
            const canApprove = userRole === 'ceo' || userRole === 'general_director';
            return (
              <div className="space-y-3 text-sm min-w-0">
                {canEditExpense(userRole, selectedExpense.submitted_by, profile?.id, selectedExpense.status) && <div className="flex justify-end gap-2">
                  <Button variant="outline" size="sm" onClick={() => startEditing(selectedExpense)}><Pencil className="h-4 w-4 mr-1" />수정</Button>
                  {isAdmin && <Button variant="outline" size="sm" className="text-destructive" onClick={() => setDeleteTarget(selectedExpense)}><Trash2 className="h-4 w-4 mr-1" />삭제</Button>}
                </div>}
                <div className="grid grid-cols-3 gap-2">
                  <div className="text-muted-foreground">청구일</div>
                  <div className="col-span-2">{selectedExpense.date}</div>
                  <div className="text-muted-foreground">청구자</div>
                  <div className="col-span-2">{submitter?.name_kr ?? '—'}</div>
                  <div className="text-muted-foreground">분류</div>
                  <div className="col-span-2">{selectedExpense.category}</div>
                  <div className="text-muted-foreground">계정과목</div>
                  <div className="col-span-2">{selectedExpense.account_subject || '—'}</div>
                  <div className="text-muted-foreground">결제수단</div>
                  <div className="col-span-2">{paymentMethodLabel(selectedExpense.payment_method || 'personal')}</div>
                  {(selectedExpense.bank_name || selectedExpense.bank_account_number || selectedExpense.bank_account_holder) && <>
                    <div className="text-muted-foreground">결제계좌</div>
                    <div className="col-span-2 break-all">{[selectedExpense.bank_name, selectedExpense.bank_account_number, selectedExpense.bank_account_holder].filter(Boolean).join(' / ')}</div>
                  </>}
                  {selectedExpense.vat_invoice && <>
                    <div className="text-muted-foreground">공급가액</div><div className="col-span-2">{formatKRW(selectedExpense.supply_amount ?? 0)}</div>
                    <div className="text-muted-foreground">부가세(10%)</div><div className="col-span-2">{formatKRW(selectedExpense.vat_amount ?? 0)}</div>
                    <div className="text-muted-foreground">세금계산서</div><div className="col-span-2"><TaxInvoiceBadge status={selectedExpense.tax_invoice_status} />{selectedExpense.tax_invoice_issued_at && <p className="mt-1 text-xs text-muted-foreground">발행 확인 {new Date(selectedExpense.tax_invoice_issued_at).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })}</p>}</div>
                  </>}
                  <div className="text-muted-foreground">{selectedExpense.vat_invoice ? '입금액 합계' : '금액'}</div>
                  <div className="col-span-2 font-semibold">{formatKRW(selectedExpense.amount)}</div>
                  <div className="text-muted-foreground">상태</div>
                  <div className="col-span-2"><StatusBadge status={selectedExpense.status} /></div>
                </div>
                {selectedExpense.vat_invoice && selectedExpense.tax_invoice_status === 'requested' && (
                  <div className="space-y-2 border-t pt-3">
                    <p className="text-xs text-warning">발행요청 상태에서도 승인할 수 있습니다. 입금 전 세금계산서 발행 확인이 필요합니다.</p>
                    {canConfirmTaxInvoice(userRole, selectedExpense.submitted_by, profile?.id) && <Button variant="outline" size="sm" disabled={confirmingInvoice} onClick={confirmTaxInvoice}><CheckCircle className="mr-1 h-4 w-4" />{confirmingInvoice ? '확인 중...' : '세금계산서 발행 확인'}</Button>}
                  </div>
                )}
                {(canApprove || selectedExpense.submitted_by === profile?.id) ? (
                  <div className="space-y-3">
                    <ExpenseVisibilityControl value={detailVisibility} onChange={setDetailVisibility} profiles={profiles} submitterId={selectedExpense.submitted_by} disabled={savingVisibility} />
                    <Button size="sm" variant="outline" disabled={savingVisibility} onClick={saveVisibility}>{savingVisibility ? '저장 중...' : '열람 권한 저장'}</Button>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">{selectedExpense.is_confidential ? '대외비 · 지정 직원 공개' : '전체 직원 공개'}</p>
                )}
                <div className="pt-2 border-t">
                  <div className="text-xs text-muted-foreground mb-1">내역</div>
                  <div className="whitespace-pre-wrap rounded-md bg-muted/50 p-3 min-h-[60px]">
                    {selectedExpense.description || '—'}
                  </div>
                </div>
                <ExpenseReceiptList urls={receiptUrls} />
                {canApprove && selectedExpense.status === 'Pending' && (
                  <div className="flex gap-2 justify-end pt-3 border-t">
                    <Button variant="outline" className="text-destructive" onClick={async () => { await handleStatusChange(selectedExpense.id, 'Rejected'); setSelectedExpense(null); }}>반려</Button>
                    <Button onClick={async () => { await handleStatusChange(selectedExpense.id, 'Approved'); setSelectedExpense(null); }}>승인</Button>
                  </div>
                )}
                {canApprove && selectedExpense.status === 'Approved' && REIMBURSABLE_METHODS.includes(selectedExpense.payment_method as PaymentMethodValue) && (
                  <div className="flex justify-end pt-3 border-t">
                    <Button onClick={async () => { await handleStatusChange(selectedExpense.id, 'Reimbursed'); setSelectedExpense(null); }}>정산 완료</Button>
                  </div>
                )}
                <div className="pt-2 border-t space-y-2">
                  <div className="flex justify-end">
                    <Button size="sm" variant="outline" className="gap-1" onClick={() => printVoucher(detailSheetRef.current)}><Printer className="h-3.5 w-3.5" />A4 인쇄 / PDF 저장</Button>
                  </div>
                  <div ref={detailSheetRef} className="rounded-lg border overflow-x-auto">
                    <ExpenseVoucherSheet
                      title={selectedExpense.title || selectedExpense.description?.split('\n')[0] || ''}
                      name={submitter?.name_kr ?? ''}
                      department={selectedExpense.department}
                      position={expenseVoucherPosition(selectedExpense.position, submitterRoles[selectedExpense.submitted_by])}
                      accountSubject={selectedExpense.account_subject}
                      items={Array.isArray(selectedExpense.items) && selectedExpense.items.length ? selectedExpense.items : [{ name: selectedExpense.description || '경비', amount: selectedExpense.vat_invoice ? selectedExpense.supply_amount ?? 0 : selectedExpense.amount, note: '' }]}
                      date={selectedExpense.date}
                      vatInvoice={selectedExpense.vat_invoice}
                      supplyAmount={selectedExpense.supply_amount}
                      vatAmount={selectedExpense.vat_amount}
                      taxInvoiceStatus={selectedExpense.tax_invoice_status}
                      bankName={selectedExpense.bank_name}
                      bankAccountNumber={selectedExpense.bank_account_number}
                      bankAccountHolder={selectedExpense.bank_account_holder}
                      approvedBy={['Approved', 'Reimbursed'].includes(selectedExpense.status) ? { '대표': '승인' } : {}}
                    />
                  </div>
                </div>
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>
      <AlertDialog open={!!deleteTarget} onOpenChange={open => { if (!open && !deleting) setDeleteTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>지출 내역을 삭제하시겠습니까?</AlertDialogTitle>
            <AlertDialogDescription>{deleteTarget?.title || deleteTarget?.description || '지출 내역'} · {formatKRW(deleteTarget?.amount || 0)}. 삭제 후 복구할 수 없으며 합계에서도 제외됩니다.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button variant="outline" disabled={deleting} onClick={() => setDeleteTarget(null)}>취소</Button>
            <Button variant="destructive" disabled={deleting} onClick={deleteExpense}>{deleting ? '삭제 중...' : '삭제 확인'}</Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>

  );
}
