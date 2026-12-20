export const TASK_TABS = ['today', 'board', 'list', 'calendar', 'gantt', 'weekly', 'archive'] as const;
export type TaskTab = typeof TASK_TABS[number];

export function resolveTaskTab(params: URLSearchParams): TaskTab {
  const tab = params.get('tab') as TaskTab | null;
  if (tab && TASK_TABS.includes(tab)) return tab;
  return params.get('assignee') ? 'board' : 'gantt';
}