import { useCallback, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { BroadcastProject, visibilityChangeTargets } from '@/lib/broadcast';

const KEY = ['broadcast-projects'];
type Item = { id: string; is_visible: boolean };
export interface VisibilityUndo { message: string; items: Item[] }

/** 방송 건 공개/숨김 전환. 화면에 먼저 반영하고, 저장이 실패하면 원래 상태로 되돌린다 */
export function useBroadcastVisibility() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [undo, setUndo] = useState<VisibilityUndo | null>(null);

  const apply = useCallback(async (items: Item[]) => {
    await queryClient.cancelQueries({ queryKey: KEY });
    const snapshot = queryClient.getQueriesData<BroadcastProject[]>({ queryKey: KEY });
    const next = new Map(items.map((i) => [i.id, i.is_visible]));
    queryClient.setQueriesData<BroadcastProject[]>({ queryKey: KEY }, (old) =>
      old?.map((p) => (next.has(p.id) ? { ...p, is_visible: next.get(p.id)! } : p)));
    try {
      for (const value of [true, false]) {
        const ids = items.filter((i) => i.is_visible === value).map((i) => i.id);
        if (ids.length === 0) continue;
        // 바뀐 행을 돌려받아, 권한이 없어 0건만 바뀐 경우도 실패로 처리한다
        const { data, error } = await supabase.from('broadcast_projects').update({ is_visible: value }).in('id', ids).select('id');
        if (error) throw new Error(error.message);
        if ((data?.length ?? 0) !== ids.length) throw new Error('공개 여부를 바꿀 권한이 없거나 이미 삭제된 방송 건입니다.');
      }
    } catch (e) {
      snapshot.forEach(([key, data]) => queryClient.setQueryData(key, data));
      queryClient.invalidateQueries({ queryKey: KEY });
      throw e;
    }
    queryClient.invalidateQueries({ queryKey: KEY });
  }, [queryClient]);

  const setVisibility = useCallback(async (projects: BroadcastProject[], visible: boolean) => {
    const targets = visibilityChangeTargets(projects, visible);
    if (targets.length === 0) return;
    try {
      await apply(targets.map((p) => ({ id: p.id, is_visible: visible })));
      const state = visible ? '전체 공개' : '숨김';
      setUndo({
        message: targets.length === 1
          ? `${targets[0].id} ${targets[0].product} (${targets[0].channel}) 건을 ${state}(으)로 바꿨습니다.`
          : `방송 ${targets.length}건을 ${state}(으)로 바꿨습니다.`,
        items: targets.map((p) => ({ id: p.id, is_visible: p.is_visible })),
      });
    } catch (e) {
      toast({ title: '공개 여부를 바꾸지 못했습니다', description: `${(e as Error).message} 원래 상태로 되돌렸습니다.`, variant: 'destructive' });
    }
  }, [apply, toast]);

  const undoChange = useCallback(async () => {
    if (!undo) return;
    const items = undo.items;
    setUndo(null);
    try {
      await apply(items);
      toast({ title: `방송 ${items.length}건의 공개 여부를 되돌렸습니다` });
    } catch (e) {
      toast({ title: '되돌리지 못했습니다', description: `${(e as Error).message} 원래 상태로 되돌렸습니다.`, variant: 'destructive' });
    }
  }, [undo, apply, toast]);

  return { undo, setVisibility, undoChange, dismissUndo: () => setUndo(null) };
}
