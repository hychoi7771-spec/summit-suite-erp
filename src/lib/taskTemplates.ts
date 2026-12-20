import { supabase } from '@/integrations/supabase/client';
import { isNonWorkingDay, loadCompanyHolidays } from '@/lib/holidays';

export type Recurrence = 'none' | 'daily' | 'weekly' | 'monthly';

export interface TaskTemplate {
  id: string;
  created_by: string;
  name: string;
  title: string;
  description: string | null;
  priority: string;
  category_id: string | null;
  assignee_id: string | null;
  project_name: string | null;
  tags: string[] | null;
  recurrence: Recurrence;
  weekdays: number[] | null;
  month_day: number | null;
  due_offset_days: number;
  is_active: boolean;
  last_generated_date: string | null;
}

export const RECURRENCE_LABEL: Record<Recurrence, string> = {
  none: '반복 없음 (수동 생성)',
  daily: '매일',
  weekly: '매주',
  monthly: '매월',
};

export const WEEKDAY_LABELS = ['일', '월', '화', '수', '목', '금', '토'];

/**
 * 매일 반복에서 주말·휴무일을 건너뛰는 옵션. 새 컬럼 없이 템플릿의 tags에 예약 표시로 저장하고,
 * 생성되는 업무의 tags에는 넣지 않는다.
 */
export const SKIP_OFFDAYS_TAG = '휴무일 제외';

export const skipsOffDays = (tpl: Pick<TaskTemplate, 'tags' | 'recurrence'>) =>
  tpl.recurrence === 'daily' && Array.isArray(tpl.tags) && tpl.tags.includes(SKIP_OFFDAYS_TAG);

export const withSkipOffDays = (tags: string[] | null | undefined, on: boolean) => {
  const base = (tags || []).filter(t => t !== SKIP_OFFDAYS_TAG);
  return on ? [...base, SKIP_OFFDAYS_TAG] : base;
};

type OffDayCheck = (d: Date) => boolean;

/** 반복 규칙만으로 그 날짜가 생성일인지(최근 생성일·사용 여부는 보지 않는다) */
function matchesRule(tpl: TaskTemplate, day: Date, isOffDay: OffDayCheck): boolean {
  if (tpl.recurrence === 'daily') return !(skipsOffDays(tpl) && isOffDay(day));
  if (tpl.recurrence === 'weekly') return (tpl.weekdays || []).includes(day.getDay());
  if (tpl.recurrence === 'monthly') {
    const lastDay = new Date(day.getFullYear(), day.getMonth() + 1, 0).getDate();
    return day.getDate() === Math.min(tpl.month_day || 1, lastDay);
  }
  return false;
}

const toISO = (d: Date) => {
  const t = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return t.toISOString().slice(0, 10);
};

/** 오늘 이 템플릿으로 업무를 생성해야 하는지 판단 */
export function isDueToday(tpl: TaskTemplate, today = new Date(), isOffDay: OffDayCheck = isNonWorkingDay): boolean {
  if (!tpl.is_active || tpl.recurrence === 'none') return false;
  if (tpl.last_generated_date === toISO(today)) return false;
  return matchesRule(tpl, today, isOffDay);
}

/**
 * 다음 생성 예정일(yyyy-MM-dd). 꺼져 있거나 수동 템플릿이면 null.
 * 실제 생성은 만든 사람이 업무 화면을 연 날에만 일어난다.
 */
export function nextRunDate(tpl: TaskTemplate, today = new Date(), isOffDay: OffDayCheck = isNonWorkingDay): string | null {
  if (!tpl.is_active || tpl.recurrence === 'none') return null;
  const day = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (tpl.last_generated_date === toISO(day)) day.setDate(day.getDate() + 1);
  for (let i = 0; i < 400; i++) {
    if (matchesRule(tpl, day, isOffDay)) return toISO(day);
    day.setDate(day.getDate() + 1);
  }
  return null;
}

export function buildTaskRow(tpl: TaskTemplate, fallbackAssignee?: string | null) {
  const today = new Date();
  const due = new Date(today);
  due.setDate(due.getDate() + (tpl.due_offset_days ?? 0));
  return {
    title: tpl.title,
    description: tpl.description || null,
    priority: tpl.priority as any,
    assignee_id: tpl.assignee_id || fallbackAssignee || null,
    start_date: toISO(today),
    due_date: toISO(due),
    tags: withSkipOffDays(tpl.tags, false),
    project_name: tpl.project_name || null,
    category_id: tpl.category_id || null,
    status: 'todo' as any,
  };
}

/** 로그인 사용자의 활성 반복 템플릿 중 오늘 생성 대상을 자동 등록. 생성 건수 반환 */
export async function runDueTemplates(profileId?: string | null): Promise<number> {
  if (!profileId) return 0;
  const { data, error } = await supabase
    .from('task_templates' as any)
    .select('*')
    .eq('created_by', profileId)
    .eq('is_active', true);
  if (error || !data) return 0;

  const templates = data as unknown as TaskTemplate[];
  // 휴무일 제외 옵션이 있을 때만 사내 휴무일을 읽는다
  if (templates.some(skipsOffDays)) await loadCompanyHolidays();
  const due = templates.filter(t => isDueToday(t));
  if (!due.length) return 0;

  const todayISO = toISO(new Date());
  let created = 0;
  for (const tpl of due) {
    const { error: insErr } = await supabase.from('tasks').insert(buildTaskRow(tpl, profileId) as any);
    if (insErr) continue;
    await supabase.from('task_templates' as any).update({ last_generated_date: todayISO }).eq('id', tpl.id);
    created += 1;
  }
  return created;
}
