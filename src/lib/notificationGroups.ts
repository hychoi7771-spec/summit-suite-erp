export type NotificationTab = 'all' | 'task' | 'approval' | 'expense' | 'stock' | 'mention';

export const NOTIFICATION_TABS: { key: NotificationTab; label: string }[] = [
  { key: 'all', label: '전체' },
  { key: 'task', label: '업무' },
  { key: 'approval', label: '결재' },
  { key: 'expense', label: '지출' },
  { key: 'stock', label: '재고' },
  { key: 'mention', label: '멘션' },
];

/** 탭별로 묶는 알림 유형(notifications.type). 여기 없는 유형은 '전체'에만 나온다. */
export const TAB_TYPES: Record<Exclude<NotificationTab, 'all'>, string[]> = {
  task: ['task', 'task_comment', 'design_comment'],
  approval: ['approval', 'leave', 'leave_overlap', 'trip'],
  expense: ['expense'],
  stock: ['stock_alert'],
  mention: ['mention'],
};

export function tabOfType(type: string | null | undefined): NotificationTab {
  const hit = (Object.keys(TAB_TYPES) as Exclude<NotificationTab, 'all'>[]).find(k => TAB_TYPES[k].includes(String(type)));
  return hit || 'all';
}

export const typeLabel = (type: string | null | undefined) => {
  const tab = tabOfType(type);
  return tab === 'all' ? '기타' : NOTIFICATION_TABS.find(t => t.key === tab)!.label;
};

/** 배지 숫자: 99를 넘으면 99+ */
export const formatBadgeCount = (n: number) => (n > 99 ? '99+' : String(Math.max(0, n)));

export interface NotificationRow {
  id: string;
  type: string;
  title: string;
  message: string | null;
  related_id: string | null;
  is_read: boolean;
  created_at: string;
}

export interface NotificationGroup {
  key: string;
  type: string;
  title: string;
  items: NotificationRow[];
  unread: number;
}

/**
 * 같은 유형·같은 제목이 이어지는 알림을 한 줄로 묶는다.
 * 주어진(불러온) 목록 범위 안에서만 묶으며 순서는 그대로 둔다.
 */
export function groupNotifications(rows: NotificationRow[]): NotificationGroup[] {
  const out: NotificationGroup[] = [];
  for (const row of rows) {
    const last = out[out.length - 1];
    if (last && last.type === row.type && last.title === row.title) {
      last.items.push(row);
      if (!row.is_read) last.unread += 1;
    } else {
      out.push({ key: row.id, type: row.type, title: row.title, items: [row], unread: row.is_read ? 0 : 1 });
    }
  }
  return out;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** 알림을 눌렀을 때 이동할 화면. related_id가 있으면 해당 업무·결재를 바로 연다. */
export function notificationTarget(n: Pick<NotificationRow, 'type' | 'related_id'>): string {
  const id = n.related_id && UUID.test(n.related_id) ? n.related_id : null;
  switch (n.type) {
    case 'task':
    case 'task_comment':
      return id ? `/tasks?tab=today&task=${id}` : '/tasks?tab=today';
    case 'design_comment':
      return '/design-reviews';
    case 'approval':
    case 'leave_overlap':
      return id ? `/approvals?tab=all&id=${id}` : '/approvals';
    case 'trip':
      return '/approvals?tab=trips';
    case 'leave':
      return '/attendance';
    case 'expense':
      return '/expenses';
    case 'stock_alert':
      return '/stock-alerts';
    case 'mention':
      return '/mentions';
    case 'notice':
      return '/notices';
    case 'meeting': // 회의록 화면은 대표 전용이라 참석자는 홈으로 보낸다
    default:
      return '/';
  }
}
