/**
 * 업무 등록 시 관리자(대표·총괄이사) 알림을 보낼지 정하는 규칙. 이 함수 한 곳에서만 판단한다.
 * - 반복 템플릿으로 생성된 업무: 보내지 않음
 * - 디자인 의뢰, 예약 등록, 긴급·높음, 타인 배정(담당자 없음 포함): 보냄
 * - 본인이 본인에게 등록한 보통·낮음 업무: 보내지 않음
 * 담당자 본인에게 가는 배정 알림은 이 규칙과 무관하게 그대로 보낸다.
 */
export interface TaskCreateNotifyInput {
  creatorId: string | null | undefined;
  assigneeId: string | null | undefined;
  priority: string | null | undefined;
  /** 예약 등록(상태가 '예약')인지 */
  scheduled?: boolean;
  isDesignRequest?: boolean;
  /** 반복 템플릿이 만든 업무인지 */
  fromTemplate?: boolean;
}

export function shouldNotifyAdminsOnTaskCreate(input: TaskCreateNotifyInput): boolean {
  if (input.fromTemplate) return false;
  if (input.isDesignRequest) return true;
  if (input.scheduled) return true;
  if (input.priority === 'urgent' || input.priority === 'high') return true;
  const selfAssigned = !!input.creatorId && input.assigneeId === input.creatorId;
  return !selfAssigned;
}
