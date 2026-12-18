// UI affordance only; database policies and triggers enforce ownership and status.
export const canEditPendingRequest = (
  requesterId: string | null | undefined,
  currentProfileId: string | null | undefined,
  status: string | null | undefined,
) => Boolean(requesterId && currentProfileId && requesterId === currentProfileId && (status === 'pending' || status === 'Pending'));

export const canEditLeaveRequest = (
  role: string | null | undefined,
  requesterId: string | null | undefined,
  currentProfileId: string | null | undefined,
  status: string | null | undefined,
) => Boolean(currentProfileId && requesterId && (
  (role === 'ceo' && (status === 'pending' || status === 'approved')) ||
  canEditPendingRequest(requesterId, currentProfileId, status)
));

export const canCancelLeaveRequest = (
  isManager: boolean,
  requesterId: string | null | undefined,
  currentProfileId: string | null | undefined,
  status: string | null | undefined,
) => Boolean(currentProfileId && requesterId && (
  (isManager && (status === 'pending' || status === 'approved')) ||
  canEditPendingRequest(requesterId, currentProfileId, status)
));
export const canRejectLeaveRequest = (role: string | null | undefined, status: string | null | undefined) =>
  role === 'ceo' && (status === 'pending' || status === 'approved');
