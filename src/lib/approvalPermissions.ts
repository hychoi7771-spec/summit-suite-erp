// UI affordance only; database policies and triggers enforce ownership and status.
export const canEditPendingRequest = (
  requesterId: string | null | undefined,
  currentProfileId: string | null | undefined,
  status: string | null | undefined,
) => Boolean(requesterId && currentProfileId && requesterId === currentProfileId && (status === 'pending' || status === 'Pending'));