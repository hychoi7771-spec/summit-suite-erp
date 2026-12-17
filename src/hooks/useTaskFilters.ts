import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { getDaysLeft } from '@/lib/taskBuckets';
import type { BoardToggles } from '@/components/tasks/types';

const TOGGLES_STORAGE_KEY = 'task-board-toggles-v2';
const DEFAULT_TOGGLES: BoardToggles = { hideDone: false, compact: false, myOnly: false, overdueOnly: false };

export type TaskDateField = 'due_date' | 'start_date';

export interface FilterChip { key: string; label: string; onRemove: () => void }

/**
 * 업무 필터 상태. 탭·담당자·카테고리·기간은 주소(?assignee= 등)에 두어 링크로 공유되고,
 * 검색어와 보기 옵션은 화면 상태로 둔다.
 */
export function useTaskFilters(opts: { profileId?: string | null; profiles: any[]; categories: any[] }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [toggles, setToggles] = useState<BoardToggles>(() => {
    if (typeof window === 'undefined') return DEFAULT_TOGGLES;
    try {
      const raw = localStorage.getItem(TOGGLES_STORAGE_KEY);
      return raw ? { ...DEFAULT_TOGGLES, ...JSON.parse(raw) } : DEFAULT_TOGGLES;
    } catch { return DEFAULT_TOGGLES; }
  });

  useEffect(() => {
    try { localStorage.setItem(TOGGLES_STORAGE_KEY, JSON.stringify(toggles)); } catch { /* noop */ }
  }, [toggles]);

  useEffect(() => {
    const id = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(id);
  }, [search]);

  const setParam = useCallback((key: string, value: string | null) => {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev);
      if (value === null || value === '') next.delete(key);
      else next.set(key, value);
      return next;
    }, { replace: true });
  }, [setSearchParams]);

  const assignee = searchParams.get('assignee') || 'all';
  const category = searchParams.get('category') || 'all';
  const dateFrom = searchParams.get('from') || '';
  const dateTo = searchParams.get('to') || '';
  const dateField: TaskDateField = searchParams.get('df') === 'start_date' ? 'start_date' : 'due_date';

  const setAssignee = useCallback((v: string) => setParam('assignee', v === 'all' ? null : v), [setParam]);
  const setCategory = useCallback((v: string) => setParam('category', v === 'all' ? null : v), [setParam]);
  const setDateField = useCallback((v: TaskDateField) => setParam('df', v === 'due_date' ? null : v), [setParam]);
  const setDateRange = useCallback((from: string, to: string) => {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev);
      if (from) next.set('from', from); else next.delete('from');
      if (to) next.set('to', to); else next.delete('to');
      return next;
    }, { replace: true });
  }, [setSearchParams]);
  const setToggle = useCallback((key: keyof BoardToggles, value: boolean) =>
    setToggles(t => ({ ...t, [key]: value })), []);

  const { profileId } = opts;

  /** 담당자 조건을 뺀 나머지 필터 */
  const matchesBase = useCallback((t: any) => {
    if (category !== 'all') {
      if (category === '__none__') { if (t.category_id) return false; }
      else if (t.category_id !== category) return false;
    }
    if (dateFrom || dateTo) {
      const d = t[dateField];
      if (!d) return false;
      if (dateFrom && d < dateFrom) return false;
      if (dateTo && d > dateTo) return false;
    }
    if (debouncedSearch) {
      const hay = [t.title, t.description, t.project_name, ...(Array.isArray(t.tags) ? t.tags : [])]
        .filter(Boolean).join(' ').toLowerCase();
      if (!hay.includes(debouncedSearch.toLowerCase())) return false;
    }
    if (toggles.overdueOnly) {
      const d = getDaysLeft(t.due_date);
      if (!(d !== null && d < 0 && t.status !== 'done')) return false;
    }
    return true;
  }, [category, dateFrom, dateTo, dateField, debouncedSearch, toggles.overdueOnly]);

  const matchesAssignee = useCallback((t: any) => {
    if (assignee !== 'all') {
      if (assignee === '__unassigned__') { if (t.assignee_id) return false; }
      else if (t.assignee_id !== assignee) return false;
    }
    if (toggles.myOnly && profileId && t.assignee_id !== profileId) return false;
    return true;
  }, [assignee, toggles.myOnly, profileId]);

  const matches = useCallback((t: any) => matchesBase(t) && matchesAssignee(t), [matchesBase, matchesAssignee]);

  const chips = useMemo<FilterChip[]>(() => {
    const out: FilterChip[] = [];
    if (category !== 'all') {
      const name = category === '__none__' ? '미분류' : opts.categories.find(c => c.id === category)?.name || '카테고리';
      out.push({ key: 'category', label: `카테고리: ${name}`, onRemove: () => setCategory('all') });
    }
    if (assignee !== 'all') {
      const name = assignee === '__unassigned__' ? '미배정' : opts.profiles.find(p => p.id === assignee)?.name_kr || '담당자';
      out.push({ key: 'assignee', label: `담당자: ${name}`, onRemove: () => setAssignee('all') });
    }
    if (dateFrom || dateTo) {
      out.push({
        key: 'date',
        label: `${dateField === 'due_date' ? '마감일' : '시작일'}: ${dateFrom || '처음'} ~ ${dateTo || '끝'}`,
        onRemove: () => setDateRange('', ''),
      });
    }
    if (toggles.myOnly) out.push({ key: 'my', label: '내 업무만', onRemove: () => setToggle('myOnly', false) });
    if (toggles.overdueOnly) out.push({ key: 'overdue', label: '기한 초과만', onRemove: () => setToggle('overdueOnly', false) });
    if (toggles.hideDone) out.push({ key: 'hideDone', label: '완료 숨김', onRemove: () => setToggle('hideDone', false) });
    return out;
  }, [category, assignee, dateFrom, dateTo, dateField, toggles, opts.categories, opts.profiles, setCategory, setAssignee, setDateRange, setToggle]);

  const clearAll = useCallback(() => {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev);
      ['assignee', 'category', 'from', 'to', 'df'].forEach(k => next.delete(k));
      return next;
    }, { replace: true });
    setToggles(t => ({ ...t, myOnly: false, overdueOnly: false, hideDone: false }));
  }, [setSearchParams]);

  return {
    searchParams, setParam,
    search, setSearch, debouncedSearch,
    assignee, setAssignee, category, setCategory,
    dateField, setDateField, dateFrom, dateTo, setDateRange,
    toggles, setToggle,
    matches, matchesBase, matchesAssignee,
    chips, clearAll,
  };
}
