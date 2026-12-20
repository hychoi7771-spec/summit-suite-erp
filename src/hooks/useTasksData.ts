import { useCallback, useEffect, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { runDueTemplates } from '@/lib/taskTemplates';
import { applyTaskChange, localDateISO, STATUS_LABELS } from '@/lib/taskBuckets';
import { fetchAllTaskRows, fetchArchiveCount, fetchDoneTotal, fetchLiveTasks } from '@/lib/taskQueries';
import type { TaskCategory } from '@/components/tasks/types';

const LIVE_KEY = ['tasks', 'live'];
const META_KEY = ['tasks', 'meta'];
const DONE_TOTAL_KEY = ['tasks', 'done-total'];

async function fetchMeta() {
  const [profRes, catRes, prodRes] = await Promise.all([
    supabase.from('profiles').select('id, name, name_kr, avatar, deleted_at'),
    supabase.from('task_categories').select('*').order('sort_order', { ascending: true }),
    supabase.from('products').select('id, name'),
  ]);
  if (profRes.error) throw profRes.error;
  if (catRes.error) throw catRes.error;
  if (prodRes.error) throw prodRes.error;
  return {
    profiles: profRes.data || [],
    categories: (catRes.data || []) as TaskCategory[],
    products: prodRes.data || [],
  };
}

/**
 * 업무 화면 데이터.
 * - 첫 로딩은 미완료 전체 + 최근 14일 완료만 가져온다.
 * - 실시간 이벤트는 바뀐 행만 로컬 목록에 반영한다(전체 재조회 없음).
 * - 과거 완료 업무는 보관함·캘린더·간트·리포트가 필요한 기간만 따로 조회한다.
 */
export function useTasksData() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();

  const live = useQuery({ queryKey: LIVE_KEY, queryFn: fetchLiveTasks, staleTime: 60_000, refetchOnWindowFocus: false });
  const meta = useQuery({ queryKey: META_KEY, queryFn: fetchMeta, staleTime: 60_000 });
  const doneTotal = useQuery({ queryKey: DONE_TOTAL_KEY, queryFn: fetchDoneTotal, staleTime: 60_000 });

  const tasks = live.data;

  const setLive = useCallback((fn: (prev: any[]) => any[]) => {
    qc.setQueryData<any[]>(LIVE_KEY, prev => fn(prev || []));
  }, [qc]);

  /** 보관함·기간 조회·완료 건수처럼 서버에서 따로 읽는 화면만 다시 읽게 한다 */
  const refreshServerViews = useCallback(() => {
    qc.invalidateQueries({ queryKey: ['tasks', 'archive'] });
    qc.invalidateQueries({ queryKey: ['tasks', 'range'] });
    qc.invalidateQueries({ queryKey: ['tasks', 'weekly'] });
    qc.invalidateQueries({ queryKey: DONE_TOTAL_KEY });
  }, [qc]);

  const upsertLocal = useCallback((row: any) => {
    if (row?.id) setLive(prev => applyTaskChange(prev, { eventType: 'UPDATE', new: row }));
  }, [setLive]);

  const removeLocal = useCallback((id: string) => {
    setLive(prev => applyTaskChange(prev, { eventType: 'DELETE', old: { id } }));
  }, [setLive]);

  /** 실시간 행만 모든 열린/캐시된 화면에 반영한다. 전체/기간 목록을 재조회하지 않는다. */
  const patchRealtime = useCallback((payload: any) => {
    setLive(prev => applyTaskChange(prev, { eventType: payload.eventType, new: payload.new, old: payload.old }));
    const id = payload.eventType === 'DELETE' ? payload.old?.id : payload.new?.id;
    if (!id) return;
    const deleted = payload.eventType === 'DELETE';
    for (const query of qc.getQueryCache().findAll({ queryKey: ['tasks'] })) {
      const kind = query.queryKey[1];
      if (kind === 'archive') {
        const params = query.queryKey[2] as Parameters<typeof fetchArchiveCount>[0];
        qc.setQueryData(query.queryKey, (prev: any) => {
          if (!prev) return prev;
          const rows = deleted
            ? prev.rows.filter((t: any) => t.id !== id)
            : prev.rows.map((t: any) => t.id === id ? { ...t, ...payload.new } : t).filter((t: any) => t.status === 'done');
          return { ...prev, rows, changed: true };
        });
        // 정확한 건수만 읽는다. 페이지 경계가 달라진 것은 사용자가 새로고침한다.
        fetchArchiveCount(params).then(total => qc.setQueryData(query.queryKey, (prev: any) => prev ? { ...prev, total } : prev)).catch(() => {});
      } else if (kind === 'range' || kind === 'report') {
        qc.setQueryData<any[]>(query.queryKey, prev => {
          if (!prev) return prev;
          return applyTaskChange(prev, { eventType: payload.eventType, new: payload.new, old: payload.old });
        });
      }
    }
    qc.invalidateQueries({ queryKey: ['tasks', 'weekly'] });
    qc.invalidateQueries({ queryKey: DONE_TOTAL_KEY });
  }, [setLive, qc]);

  // 실시간: 바뀐 행만 반영
  useEffect(() => {
    const channel = supabase
      .channel('tasks-page-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tasks' }, (payload: any) => {
        patchRealtime(payload);
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [patchRealtime]);

  // 예약 업무: 시작일이 되면 '할 일'로 자동 전환
  const promotedRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!tasks) return;
    const today = localDateISO();
    const due = tasks.filter(t => t.status === 'scheduled' && t.start_date && t.start_date <= today && !promotedRef.current.has(t.id));
    if (due.length === 0) return;
    const ids = due.map(t => t.id);
    ids.forEach(id => promotedRef.current.add(id));
    (async () => {
      const { data, error } = await supabase.from('tasks').update({ status: 'todo' as any }).in('id', ids).select('*');
      if (error) return;
      const changed = data || [];
      if (changed.length === 0) return;
      setLive(prev => changed.reduce((acc, row) => applyTaskChange(acc, { eventType: 'UPDATE', new: row }), prev));
      if (profile) {
        await supabase.from('task_history').insert(
          changed.map((t: any) => ({ task_id: t.id, user_id: profile.id, field_name: 'status', old_value: 'scheduled', new_value: 'todo' })),
        );
      }
    })();
  }, [tasks, profile, setLive]);

  // 반복 템플릿: 오늘 생성 대상 자동 등록 (화면 진입 시 1회)
  const templatesRanRef = useRef(false);
  useEffect(() => {
    if (!tasks || !profile?.id || templatesRanRef.current) return;
    templatesRanRef.current = true;
    (async () => {
      try {
        const since = new Date().toISOString();
        const created = await runDueTemplates(profile?.id);
        if (created > 0) {
          toast({ title: '반복 업무 자동 생성', description: `${created}건의 업무가 템플릿에서 생성되었습니다.` });
          const generated = await fetchAllTaskRows(q => q.gte('created_at', since));
          for (const row of generated || []) upsertLocal(row);
        }
      } catch { /* noop */ }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tasks, profile?.id]);

  /**
   * 한 건 수정. 화면에 먼저 반영하고, 실패하거나 권한이 없어 반영되지 않으면 되돌린다.
   * history를 주면 변경 이력을 남긴다.
   */
  const updateTask = useCallback(async (
    task: any,
    patch: Record<string, any>,
    history?: { field: string; oldValue: string | null; newValue: string | null },
  ): Promise<boolean> => {
    const before = task;
    setLive(prev => prev.some(t => t.id === task.id)
      ? prev.map(t => t.id === task.id ? { ...t, ...patch } : t)
      : prev);
    const { data, error } = await supabase.from('tasks').update(patch as any).eq('id', task.id).select('*').maybeSingle();
    if (error || !data) {
      setLive(prev => prev.map(t => t.id === task.id ? before : t));
      toast({
        title: '변경하지 못했습니다',
        description: error?.message || '본인 담당 업무 또는 관리자만 변경할 수 있습니다.',
        variant: 'destructive',
      });
      return false;
    }
    upsertLocal(data);
    refreshServerViews();
    if (history && profile) {
      await supabase.from('task_history').insert({
        task_id: task.id, user_id: profile.id, field_name: history.field,
        old_value: history.oldValue, new_value: history.newValue,
      });
    }
    return true;
  }, [setLive, upsertLocal, refreshServerViews, profile, toast]);

  const changeStatus = useCallback(async (task: any, newStatus: string) => {
    if (task.status === newStatus) return false;
    const ok = await updateTask(task, { status: newStatus }, { field: 'status', oldValue: task.status, newValue: newStatus });
    if (ok) toast({ title: `${STATUS_LABELS[task.status] || task.status} → ${STATUS_LABELS[newStatus] || newStatus}` });
    return ok;
  }, [updateTask, toast]);

  const deleteTask = useCallback(async (taskId: string) => {
    const { data: removed, error } = await supabase.from('tasks').delete().eq('id', taskId).select('id');
    if (error || !removed?.length) {
      toast({ title: '삭제 실패', description: error?.message || '삭제 권한이 없습니다.', variant: 'destructive' });
      return false;
    }
    removeLocal(taskId);
    refreshServerViews();
    toast({ title: '업무 삭제 완료' });
    return true;
  }, [removeLocal, refreshServerViews, toast]);

  /** 불러온 범위(미완료 + 최근 완료)만 다시 읽는다 */
  const reload = useCallback(() => {
    live.refetch();
    refreshServerViews();
  }, [live, refreshServerViews]);

  return {
    /** 미완료 전체 + 최근 14일 완료 (+ 이 화면에서 실시간으로 바뀐 행) */
    tasks: tasks || [],
    profiles: meta.data?.profiles || [],
    categories: meta.data?.categories || [],
    products: meta.data?.products || [],
    /** 완료 업무 전체 건수 (count 쿼리, 불러온 목록 길이가 아님) */
    doneTotal: doneTotal.data ?? null,
    loading: live.isLoading || meta.isLoading,
    error: (live.error || meta.error) as Error | null,
    reload,
    reloadMeta: () => meta.refetch(),
    upsertLocal,
    removeLocal,
    updateTask,
    changeStatus,
    deleteTask,
    refreshServerViews,
  };
}
