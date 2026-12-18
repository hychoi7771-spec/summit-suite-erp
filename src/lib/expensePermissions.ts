// UI affordance only; expenses RLS remains authoritative for writes.
import { canEditPendingRequest } from './approvalPermissions';

export const canManageExpenses = (role: string | null | undefined) =>
  role === 'ceo' || role === 'general_director';

export const canEditExpense = (role: string | null | undefined, submitterId: string | null | undefined, currentProfileId: string | null | undefined, status: string | null | undefined) =>
  canManageExpenses(role) || canEditPendingRequest(submitterId, currentProfileId, status);

// 세금계산서 발행 확인: 관리자 또는 해당 지출을 올린 담당자 본인.
export const canConfirmTaxInvoice = (role: string | null | undefined, submitterId: string | null | undefined, currentProfileId: string | null | undefined) =>
  canManageExpenses(role) || (!!submitterId && submitterId === currentProfileId);
