import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { useTasksData } from '@/hooks/useTasksData';
const mocks = vi.hoisted(() => ({ listener: null as any, live: vi.fn(), count: vi.fn(), archiveCount: vi.fn() }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'p' } }) }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/lib/taskTemplates', () => ({ runDueTemplates: async () => 0 }));
vi.mock('@/lib/taskQueries', () => ({ fetchLiveTasks: mocks.live, fetchDoneTotal: mocks.count, fetchArchiveCount: mocks.archiveCount }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  from: () => { const q: any = {}; for (const k of ['select', 'order']) q[k] = () => q; q.then = (ok: any) => Promise.resolve({ data: [] }).then(ok); return q; },
  channel: () => { const q: any = { on: (_: any, __: any, cb: any) => { mocks.listener = cb; return q; }, subscribe: () => q }; return q; },
  removeChannel: vi.fn(),
} }));

describe('실시간 업무 목록 반영', () => {
  it('INSERT/UPDATE/DELETE는 바뀐 행만 반영하고 live/range/report/archive 목록을 재조회하지 않는다', async () => {
    mocks.live.mockResolvedValue([{ id: 'a', title: 'A', status: 'todo' }]);
    mocks.count.mockResolvedValue(1); mocks.archiveCount.mockResolvedValue(1);
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const periodFetch = vi.fn();
    qc.setQueryData(['tasks', 'range', 'calendar'], [{ id: 'a', title: 'A', status: 'todo' }]);
    const params = { page: 0, month: '', assignee: 'all', category: 'all', search: '' };
    qc.setQueryData(['tasks', 'archive', params], { rows: [{ id: 'b', title: 'B', status: 'done' }], total: 1 });
    const { result } = renderHook(() => useTasksData(), { wrapper: ({ children }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider> });
    await waitFor(() => expect(result.current.loading).toBe(false));
    act(() => mocks.listener({ eventType: 'INSERT', new: { id: 'b', title: 'B', status: 'done' } }));
    await waitFor(() => expect(result.current.tasks).toHaveLength(2));
    act(() => mocks.listener({ eventType: 'UPDATE', new: { id: 'b', title: '수정된 B', status: 'done' } }));
    await waitFor(() => expect(result.current.tasks.find(t => t.id === 'b')?.title).toBe('수정된 B'));
    expect((qc.getQueryData<any>(['tasks', 'archive', params])).rows[0].title).toBe('수정된 B');
    expect(qc.getQueryData<any>(['tasks', 'archive', params]).changed).toBe(true);
    act(() => mocks.listener({ eventType: 'DELETE', old: { id: 'b' } }));
    await waitFor(() => expect(result.current.tasks.map(t => t.id)).toEqual(['a']));
    expect(qc.getQueryData<any>(['tasks', 'archive', params]).rows).toHaveLength(0);
    expect(mocks.live).toHaveBeenCalledTimes(1);
    expect(qc.getQueryState(['tasks', 'range', 'calendar'])?.isInvalidated).toBe(false);
    expect(qc.getQueryState(['tasks', 'archive', params])?.isInvalidated).toBe(false);
    qc.clear();
  });
});
