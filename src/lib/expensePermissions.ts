// UI affordance only; expenses RLS remains authoritative for writes.
import { canEditPendingRequest } from './approvalPermissions';

export const canManageExpenses = (role: string | null | undefined) =>
  role === 'ceo' || role === 'general_director';

export const canEditExpense = (role: string | null | undefined, submitterId: string | null | undefined, currentProfileId: string | null | undefined, status: string | null | undefined) =>
  canManageExpenses(role) || canEditPendingRequest(submitterId, currentProfileId, status);