import { useCallback, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { format, parseISO } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import {
  BroadcastSchedule, SCHEDULE_COLUMNS, moveScheduleDates, recordingShiftCandidates,
} from '@/lib/broadcastSchedule';

const KEY = ['broadcast-schedules'];
type DateValues = { start_date: string | null; end_date: string | null };
type Patch = { id: string; values: Partial<Omit<BroadcastSchedule, 'id'>> };
export type NewSchedule = Omit<BroadcastSchedule, 'id'>;
export interface StaffOption { id: string; name: string }
export interface ShiftPrompt {
  recordingTitle: string;
  candidates: ReturnType<typeof recordingShiftCandidates>;
}
export interface UndoState { message: string; items: ({ id: string } & DateValues)[] }

const fmt = (d: string | null) => (d ? format(parseISO(d), 'M/d') : '날짜 미정');

export function useBroadcastSchedules() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [undo, setUndo] = useState<UndoState | null>(null);
  const [shiftPrompt, setShiftPrompt] = useState<ShiftPrompt | null>(null);

  const query = useQuery({
    queryKey: KEY,
    queryFn: async (): Promise<BroadcastSchedule[]> => {
      const { data, error } = await supabase.from('broadcast_schedules').select(SCHEDULE_COLUMNS).order('start_date', { nullsFirst: false }).order('id');
      if (error) throw new Error(error.message);
      return (data ?? []) as BroadcastSchedule[];
    },
  });
  const staffQuery = useQuery({
    queryKey: ['broadcast-staff'],
    queryFn: async (): Promise<StaffOption[]> => {
      const { data, error } = await supabase.from('profiles').select('id, name, name_kr').is('deleted_at', null).order('name_kr');
      if (error) throw new Error(error.message);
      return (data ?? []).map((p) => ({ id: p.id, name: p.name_kr || p.name || '이름 없음' }));
    },
  });

  const current = useCallback(() => queryClient.getQueryData<BroadcastSchedule[]>(KEY) ?? [], [queryClient]);
  const failed = useCallback((title: string, e: unknown) =>
    toast({ title, description: `${(e as Error).message} 원래 값으로 되돌렸습니다.`, variant: 'destructive' }), [toast]);

  /** 화면에 먼저 반영하고, 저장이 실패하면 원래 값으로 되돌린다 */
  const patchMany = useCallback(async (patches: Patch[]) => {
    const snapshot = current();
    queryClient.setQueryData<BroadcastSchedule[]>(KEY, snapshot.map((s) => {
      const p = patches.find((x) => x.id === s.id);
      return p ? { ...s, ...p.values } : s;
    }));
    try {
      for (const p of patches) {
        const { data, error } = await supabase.from('broadcast_schedules').update(p.values).eq('id', p.id).select('id');
        if (error) throw new Error(error.message);
        if (!data?.length) throw new Error('수정 권한이 없거나 이미 삭제된 일정입니다.');
      }
    } catch (e) {
      queryClient.setQueryData(KEY, snapshot);
      queryClient.invalidateQueries({ queryKey: KEY });
      throw e;
    }
    queryClient.invalidateQueries({ queryKey: KEY });
  }, [current, queryClient]);

  const update = useCallback(async (id: string, values: Patch['values'], opts: { undoable?: boolean } = {}) => {
    const prev = current().find((s) => s.id === id);
    if (!prev) throw new Error('일정을 찾을 수 없습니다.');
    await patchMany([{ id, values }]);
    const dateChanged = 'start_date' in values && values.start_date !== prev.start_date;
    if (opts.undoable && dateChanged) {
      setUndo({
        message: `「${prev.title}」 일정을 ${fmt(prev.start_date)}에서 ${fmt(values.start_date ?? null)}(으)로 옮겼습니다.`,
        items: [{ id, start_date: prev.start_date, end_date: prev.end_date }],
      });
    } else if (dateChanged) {
      setUndo(null);
    }
    // 녹화일이 바뀌면 나머지 자동 일정도 옮길지 묻는다
    if (prev.kind === '녹화' && dateChanged && prev.start_date && values.start_date) {
      const candidates = recordingShiftCandidates(current(), id, prev.project_id, prev.start_date, values.start_date);
      if (candidates.length > 0) setShiftPrompt({ recordingTitle: prev.title, candidates });
    }
  }, [current, patchMany]);

  const move = useCallback(async (id: string, newStart: string) => {
    const prev = current().find((s) => s.id === id);
    if (!prev || prev.start_date === newStart) return;
    try {
      await update(id, moveScheduleDates(prev, newStart), { undoable: true });
    } catch (e) {
      failed('일정을 옮기지 못했습니다', e);
    }
  }, [current, update, failed]);

  const confirmShift = useCallback(async () => {
    if (!shiftPrompt) return;
    const { candidates } = shiftPrompt;
    setShiftPrompt(null);
    try {
      await patchMany(candidates.map((c) => ({ id: c.schedule.id, values: { start_date: c.start_date, end_date: c.end_date } })));
      setUndo((u) => u && {
        ...u,
        items: [...u.items, ...candidates.map((c) => ({ id: c.schedule.id, start_date: c.schedule.start_date, end_date: c.schedule.end_date }))],
      });
      toast({ title: `자동 일정 ${candidates.length}건을 함께 옮겼습니다` });
    } catch (e) {
      failed('자동 일정을 옮기지 못했습니다', e);
    }
  }, [shiftPrompt, patchMany, toast, failed]);

  const undoMove = useCallback(async () => {
    if (!undo) return;
    const items = undo.items;
    setUndo(null);
    try {
      await patchMany(items.map(({ id, ...values }) => ({ id, values })));
      toast({ title: '일정을 원래 날짜로 되돌렸습니다' });
    } catch (e) {
      failed('되돌리지 못했습니다', e);
    }
  }, [undo, patchMany, toast, failed]);

  const create = useCallback(async (rows: NewSchedule[]) => {
    if (rows.length === 0) return;
    const { data, error } = await supabase.from('broadcast_schedules').insert(rows).select(SCHEDULE_COLUMNS);
    if (error) throw new Error(error.code === '23505' ? '같은 이름의 자동 일정이 이미 있습니다.' : error.message);
    queryClient.setQueryData<BroadcastSchedule[]>(KEY, [...current(), ...((data ?? []) as BroadcastSchedule[])]);
    queryClient.invalidateQueries({ queryKey: KEY });
  }, [current, queryClient]);

  const remove = useCallback(async (id: string) => {
    const snapshot = current();
    queryClient.setQueryData<BroadcastSchedule[]>(KEY, snapshot.filter((s) => s.id !== id));
    const { data, error } = await supabase.from('broadcast_schedules').delete().eq('id', id).select('id');
    if (error || !data?.length) {
      queryClient.setQueryData(KEY, snapshot);
      queryClient.invalidateQueries({ queryKey: KEY });
      throw new Error(error?.message ?? '삭제 권한이 없거나 이미 삭제된 일정입니다.');
    }
    setUndo((u) => (u && u.items.some((i) => i.id === id) ? null : u));
    queryClient.invalidateQueries({ queryKey: KEY });
  }, [current, queryClient]);

  const toggleDone = useCallback(async (s: BroadcastSchedule) => {
    try {
      await update(s.id, { status: s.status === '완료' ? '예정' : '완료' });
    } catch (e) {
      failed('완료 상태를 바꾸지 못했습니다', e);
    }
  }, [update, failed]);

  return {
    schedules: query.data ?? [],
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
    staff: staffQuery.data ?? [],
    update, move, create, remove, toggleDone,
    undo, undoMove, dismissUndo: () => setUndo(null),
    shiftPrompt, confirmShift, dismissShift: () => setShiftPrompt(null),
  };
}
export type BroadcastScheduleApi = ReturnType<typeof useBroadcastSchedules>;
