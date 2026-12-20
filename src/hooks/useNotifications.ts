import { useCallback, useEffect } from 'react';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { NOTIFICATION_TABS, TAB_TYPES, type NotificationRow, type NotificationTab } from '@/lib/notificationGroups';

export const NOTIFICATION_PAGE = 100;

const forTab = (q: any, tab: NotificationTab) => (tab === 'all' ? q : q.in('type', TAB_TYPES[tab]));

/** 안 읽은 알림 건수(count 전용 쿼리). before가 있으면 그 시각까지 온 알림만 센다. */
export async function countUnread(userId: string, tab: NotificationTab, before?: string): Promise<number> {
  let q: any = forTab(supabase.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('is_read', false), tab);
  if (before) q = q.lte('created_at', before);
  const { count, error } = await q;
  if (error) throw error;
  return count ?? 0;
}

const chunk = <T,>(arr: T[], size: number) => Array.from({ length: Math.ceil(arr.length / size) }, (_, i) => arr.slice(i * size, i * size + size));

/**
 * 알림 패널 데이터. 모든 조회·읽음 처리는 로그인한 본인 알림(user_id)으로 한정한다.
 * 배지와 탭 숫자는 count 쿼리로 구하고, 목록은 100건씩 이어서 불러온다.
 */
export function useNotifications(opts: { open: boolean; tab: NotificationTab; includeRead: boolean }) {
  const { user } = useAuth();
  const uid = user?.id;
  const qc = useQueryClient();

  const unreadTotal = useQuery({
    queryKey: ['notifications', 'unread-total', uid],
    queryFn: () => countUnread(uid!, 'all'),
    enabled: !!uid,
  });

  const tabCounts = useQuery({
    queryKey: ['notifications', 'tab-counts', uid],
    queryFn: async () => {
      const keys = NOTIFICATION_TABS.map(t => t.key).filter(k => k !== 'all');
      const counts = await Promise.all(keys.map(k => countUnread(uid!, k)));
      return Object.fromEntries(keys.map((k, i) => [k, counts[i]])) as Record<Exclude<NotificationTab, 'all'>, number>;
    },
    enabled: !!uid && opts.open,
  });

  const list = useInfiniteQuery({
    queryKey: ['notifications', 'list', uid, opts.tab, opts.includeRead],
    enabled: !!uid && opts.open,
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      let q: any = forTab(supabase.from('notifications').select('*', { count: 'exact' }).eq('user_id', uid!), opts.tab);
      if (!opts.includeRead) q = q.eq('is_read', false);
      const { data, error, count } = await q
        .order('created_at', { ascending: false }).order('id', { ascending: false })
        .range(pageParam, pageParam + NOTIFICATION_PAGE - 1);
      if (error) throw error;
      return { rows: (data || []) as NotificationRow[], total: count ?? 0 };
    },
    // 받은 행 수만큼 이어 읽고, 정확한 건수에 도달하거나 빈 응답이 오면 끝
    getNextPageParam: (last, pages) => {
      const loaded = pages.reduce((n, p) => n + p.rows.length, 0);
      return last.rows.length === 0 || loaded >= last.total ? undefined : loaded;
    },
  });

  const refresh = useCallback(() => qc.invalidateQueries({ queryKey: ['notifications'] }), [qc]);

  useEffect(() => {
    if (!uid) return;
    const channel = supabase
      .channel('notifications-realtime')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications' }, () => { refresh(); })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [uid, refresh]);

  /** 고른 알림만 읽음 처리(본인 알림만) */
  const markRead = useCallback(async (ids: string[]) => {
    if (!uid || ids.length === 0) return false;
    for (const part of chunk(ids, 100)) {
      const { error } = await supabase.from('notifications').update({ is_read: true }).eq('user_id', uid).in('id', part);
      if (error) { await refresh(); return false; }
    }
    await refresh();
    return true;
  }, [uid, refresh]);

  /** 현재 탭의 안 읽은 알림을 모두 읽음 처리(본인 알림만, 확인 창을 연 시각까지 온 것만) */
  const markTabRead = useCallback(async (tab: NotificationTab, before: string) => {
    if (!uid) return false;
    const { error } = await forTab(
      supabase.from('notifications').update({ is_read: true }).eq('user_id', uid).eq('is_read', false).lte('created_at', before),
      tab,
    );
    await refresh();
    return !error;
  }, [uid, refresh]);

  const remove = useCallback(async (id: string) => {
    if (!uid) return false;
    const { error } = await supabase.from('notifications').delete().eq('user_id', uid).eq('id', id);
    await refresh();
    return !error;
  }, [uid, refresh]);

  const rows = (list.data?.pages || []).flatMap(p => p.rows);

  return {
    userId: uid,
    unreadTotal: unreadTotal.data ?? 0,
    tabCounts: tabCounts.data,
    rows,
    loading: list.isLoading,
    error: list.isError,
    hasMore: !!list.hasNextPage,
    loadingMore: list.isFetchingNextPage,
    loadMore: () => list.fetchNextPage(),
    retry: () => list.refetch(),
    markRead,
    markTabRead,
    remove,
  };
}
