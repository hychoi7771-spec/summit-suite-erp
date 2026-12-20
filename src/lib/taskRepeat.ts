import type { TaskTemplate } from '@/lib/taskTemplates';

export const REPEAT_SUGGEST_MIN = 5;
export const REPEAT_SUGGEST_TOP = 5;

/** 같은 업무로 볼 제목 키: 공백·숫자·기호 차이는 무시한다 */
export function repeatTitleKey(title: string | null | undefined): string {
  const base = String(title || '').normalize('NFKC').toLowerCase();
  const letters = base.replace(/[^\p{L}]+/gu, '');
  return letters || base.replace(/\s+/g, '');
}

export interface TemplatePrefill {
  title: string;
  description: string;
  priority: string;
  category_id: string;
  assignee_id: string;
  project_name: string;
}

/** 업무 한 건의 내용으로 템플릿 입력란을 채운다(저장은 사용자가 한다) */
export function templatePrefillFromTask(task: any): TemplatePrefill {
  return {
    title: task?.title || '',
    description: task?.description || '',
    priority: task?.priority || 'medium',
    category_id: task?.category_id || '',
    assignee_id: task?.assignee_id || '',
    project_name: task?.project_name || '',
  };
}

export interface RepeatSuggestion { key: string; count: number; sample: any }

/**
 * 같은 제목으로 5건 이상 등록된 업무 상위 5개. 이미 같은 제목의 템플릿이 있으면 뺀다.
 * rows는 한 담당자의 기간 내 업무 전체여야 한다.
 */
export function buildRepeatSuggestions(
  rows: any[],
  templates: Pick<TaskTemplate, 'title' | 'assignee_id'>[] = [],
  assigneeId?: string | null,
): RepeatSuggestion[] {
  const taken = new Set(
    templates.filter(t => !assigneeId || !t.assignee_id || t.assignee_id === assigneeId).map(t => repeatTitleKey(t.title)),
  );
  const map = new Map<string, RepeatSuggestion>();
  for (const row of rows) {
    const key = repeatTitleKey(row.title);
    if (!key || taken.has(key)) continue;
    const hit = map.get(key);
    if (!hit) map.set(key, { key, count: 1, sample: row });
    else {
      hit.count += 1;
      if (String(row.created_at || '') > String(hit.sample.created_at || '')) hit.sample = row;
    }
  }
  return [...map.values()]
    .filter(s => s.count >= REPEAT_SUGGEST_MIN)
    .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key))
    .slice(0, REPEAT_SUGGEST_TOP);
}
