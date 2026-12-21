import { useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarClock, Eye, EyeOff, MonitorPlay, Plus, Search, Undo2, X } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { PageHeader } from '@/components/shared/PageHeader';
import { PageSkeleton } from '@/components/shared/PageSkeleton';
import { EmptyState } from '@/components/shared/EmptyState';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import {
  BROADCAST_PROJECT_COLUMNS, BROADCAST_STAGES, BroadcastDoc, BroadcastProject, buildBroadcastMatrix,
  canManageBroadcast, countByStage, filterBroadcastProjects, formatBroadcastPrice, isActiveStage, sortByChannelProduct, stageBarClass,
  VISIBILITY_HINT, VISIBILITY_LABEL, sameProductVisibilityTargets, visibilityChangeTargets, visibilityState,
} from '@/lib/broadcast';
import { HiddenTag } from '@/components/broadcast/HiddenTag';
import { VisibilityButton } from '@/components/broadcast/VisibilityButton';
import { useBroadcastVisibility } from '@/hooks/useBroadcastVisibility';
import { StageBadge } from '@/components/broadcast/StageBadge';
import { BroadcastDetailSheet } from '@/components/broadcast/BroadcastDetailSheet';
import { BroadcastCopyResult, BroadcastProjectForm } from '@/components/broadcast/BroadcastProjectForm';
import { CopyChannelButton } from '@/components/broadcast/CopyChannelButton';
import { useToast } from '@/hooks/use-toast';
import { ScheduleTab } from '@/components/broadcast/schedule/ScheduleTab';
import { ScheduleEditDialog, ScheduleEditorState } from '@/components/broadcast/schedule/ScheduleEditDialog';
import { PrepFillDialog } from '@/components/broadcast/schedule/PrepFillDialog';
import { ScheduleOverlays } from '@/components/broadcast/schedule/ScheduleOverlays';
import { useBroadcastSchedules } from '@/hooks/useBroadcastSchedules';
import { cn } from '@/lib/utils';

const ALL = 'all';

export default function Broadcasts() {
  const { userRole } = useAuth();
  const canManage = canManageBroadcast(userRole);
  const [params, setParams] = useSearchParams();
  const [form, setForm] = useState<{ open: boolean; project: BroadcastProject | null; copyFrom?: BroadcastProject | null }>({ open: false, project: null });
  const { toast } = useToast();
  const queryClient = useQueryClient();
  /** 상품에 건이 여러 개일 때 어느 건을 복사할지 고른다 */
  const [copyPick, setCopyPick] = useState<{ product: string; items: BroadcastProject[] } | null>(null);
  /** 방금 채널 추가 복사로 만든 건. 안내와 되돌리기에 쓴다 */
  const [copied, setCopied] = useState<BroadcastCopyResult | null>(null);
  const [undoingCopy, setUndoingCopy] = useState(false);
  const undoCopyBusy = useRef(false);

  const [editor, setEditor] = useState<ScheduleEditorState>(null);
  const [fillFor, setFillFor] = useState<string | null>(null);
  const scheduleApi = useBroadcastSchedules();
  const visibility = useBroadcastVisibility();
  const [picked, setPicked] = useState<Set<string>>(new Set());
  /** 여러 건을 한 번에 바꾸기 전 확인 */
  const [bulk, setBulk] = useState<{ label: string; targets: BroadcastProject[]; visible: boolean } | null>(null);

  /** 같은 상품이 여러 건일 때 이 채널만 바꿀지 상품 전체를 바꿀지 고른다 */
  const [choice, setChoice] = useState<{ project: BroadcastProject; visible: boolean; all: BroadcastProject[] } | null>(null);

  const viewParam = params.get('view');
  const view = viewParam === 'list' || viewParam === 'board' ? viewParam : 'schedule';
  const filters = {
    corp: params.get('corp') ?? '', channel: params.get('channel') ?? '',
    stage: params.get('stage') ?? '', q: params.get('q') ?? '',
    // 공개 상태 필터는 관리자에게만 의미가 있다
    visibility: canManage ? params.get('vis') ?? '' : '',
  };
  const selectedId = params.get('id');
  const setParam = (key: string, value: string | null) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value) next.set(key, value); else next.delete(key);
      return next;
    }, { replace: key !== 'id' && key !== 'view' });

  const projectsQuery = useQuery({
    queryKey: ['broadcast-projects', canManage],
    queryFn: async (): Promise<BroadcastProject[]> => {
      const { data, error } = await supabase.from('broadcast_projects').select(BROADCAST_PROJECT_COLUMNS).order('id');
      if (error) throw new Error(error.message);
      const rows = (data ?? []) as unknown as BroadcastProject[];
      if (!canManage) return rows;
      // 조건(수수료·매입가·정액)은 관리자 전용 경로로만 받는다
      const { data: cond, error: condError } = await supabase.rpc('broadcast_project_conditions');
      if (condError) throw new Error(condError.message);
      const byId = new Map((cond ?? []).map((c: { id: string; conditions: string | null }) => [c.id, c.conditions]));
      return rows.map((r) => ({ ...r, conditions: byId.get(r.id) ?? null }));
    },
  });
  const docsQuery = useQuery({
    queryKey: ['broadcast-docs'],
    queryFn: async (): Promise<BroadcastDoc[]> => {
      const { data, error } = await supabase.from('broadcast_docs').select('id, project_id, category, title, note, doc_date, url').order('id');
      if (error) throw new Error(error.message);
      return (data ?? []) as BroadcastDoc[];
    },
  });

  const projects = useMemo(() => projectsQuery.data ?? [], [projectsQuery.data]);
  const docs = useMemo(
    () => (docsQuery.data ?? []).filter((d) => canManage || d.category !== '원가'),
    [docsQuery.data, canManage],
  );
  const stageCounts = useMemo(() => countByStage(projects), [projects]);
  const maxCount = Math.max(1, ...stageCounts.map((s) => s.count));
  const activeCount = projects.filter((p) => isActiveStage(p.stage)).length;
  const matrix = useMemo(() => buildBroadcastMatrix(projects), [projects]);
  // 목록 기본 정렬: 홈쇼핑사 → 상품
  const filtered = useMemo(() => sortByChannelProduct(filterBroadcastProjects(projects, filters)), [projects, filters.corp, filters.channel, filters.stage, filters.q, filters.visibility]); // eslint-disable-line react-hooks/exhaustive-deps
  const selected = projects.find((p) => p.id === selectedId) ?? null;
  const corps = Array.from(new Set(projects.map((p) => p.corp)));
  const channels = Array.from(new Set(projects.map((p) => p.channel)));

  const pickedProjects = projects.filter((p) => picked.has(p.id));
  const allFilteredPicked = filtered.length > 0 && filtered.every((p) => picked.has(p.id));
  const togglePick = (id: string, on: boolean) =>
    setPicked((prev) => { const next = new Set(prev); if (on) next.add(id); else next.delete(id); return next; });
  const bulkTargets = bulk ? visibilityChangeTargets(bulk.targets, bulk.visible) : [];
  const undoHere = visibility.undo;

  const requestVisibility = (project: BroadcastProject, visible: boolean) => {
    const all = sameProductVisibilityTargets(projects, project, visible);
    if (all.length > 1 && all.some((x) => x.id === project.id)) setChoice({ project, visible, all });
    else visibility.setVisibility([project], visible);
  };

  const startCopy = (project: BroadcastProject) => {
    if (!canManage) return;
    setCopyPick(null);
    setForm({ open: true, project: null, copyFrom: project });
  };

  /** 방금 복사해 만든 건만 지운다. 연결 자료도 함께 지워지고 원본은 그대로다 */
  const undoCopy = async () => {
    if (!copied || undoCopyBusy.current) return;
    undoCopyBusy.current = true;
    setUndoingCopy(true);
    const target = copied;
    try {
      const { data, error } = await supabase.from('broadcast_projects').delete().eq('id', target.id).select('id');
      if (error) throw new Error(error.message);
      if ((data?.length ?? 0) === 0) throw new Error('이미 삭제되었거나 삭제할 권한이 없습니다.');
      setCopied(null);
      if (selectedId === target.id) setParam('id', null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['broadcast-projects'] }),
        queryClient.invalidateQueries({ queryKey: ['broadcast-docs'] }),
      ]);
      toast({ title: `${target.id} ${target.product} (${target.channel}) 건 추가를 되돌렸습니다` });
    } catch (e) {
      toast({ title: '되돌리지 못했습니다', description: (e as Error).message, variant: 'destructive' });
    } finally {
      undoCopyBusy.current = false;
      setUndoingCopy(false);
    }
  };

  /** 새 건은 「1 기획」이라 기본 보기(진행 중 홈쇼핑사)에 없을 수 있어, 전체 홈쇼핑사 타임라인으로 옮긴다 */
  const showAllTimeline = () =>
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      ['id', 'view', 'sv', 'channel', 'corp', 'assignee'].forEach((k) => next.delete(k));
      next.set('scope', 'all');
      return next;
    });

  if (projectsQuery.isLoading) return <PageSkeleton />;

  const summary = [
    { label: '전체', value: projects.length },
    { label: '진행 중', value: activeCount, strong: true },
    { label: '확인 필요', value: projects.filter((p) => p.stage === '확인 필요').length },
    { label: '보류·중단', value: projects.filter((p) => p.stage === '보류·중단').length },
  ];

  const filterSelect = (key: 'corp' | 'channel' | 'stage', label: string, options: readonly string[]) => (
    <Select value={filters[key] || ALL} onValueChange={(v) => setParam(key, v === ALL ? null : v)}>
      <SelectTrigger className="w-full sm:w-44" aria-label={`${label} 필터`}><SelectValue /></SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>{label} 전체</SelectItem>
        {options.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}
      </SelectContent>
    </Select>
  );

  return (
    <div className="space-y-5">
      <PageHeader
        icon={MonitorPlay}
        tone="brand"
        title="홈쇼핑 방송"
        description="상품·채널별 방송 진행 단계와 연결 자료"
        actions={canManage && (
          <Button onClick={() => setForm({ open: true, project: null, copyFrom: null })}>
            <Plus className="h-4 w-4 mr-1.5" />방송 건 등록
          </Button>
        )}
      />

      {projectsQuery.isError ? (
        <EmptyState icon={MonitorPlay} tone="rose" title="방송 현황을 불러오지 못했습니다"
          description={(projectsQuery.error as Error).message}
          action={{ label: '다시 시도', onClick: () => projectsQuery.refetch() }} />
      ) : (
        <>
          {view !== 'schedule' && <section aria-label="진행 요약" className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-4">
            <div className="grid grid-cols-2 gap-3">
              {summary.map((s) => (
                <div key={s.label} className={cn('rounded-xl border bg-card p-4', s.strong ? 'border-primary/40' : 'border-border/70')}>
                  <p className="text-xs font-semibold text-muted-foreground">{s.label}</p>
                  <p className={cn('text-3xl font-bold tabular-nums mt-1', s.strong && 'text-primary')}>
                    {s.value}<span className="text-sm font-medium text-muted-foreground ml-1">건</span>
                  </p>
                </div>
              ))}
            </div>
            <div className="rounded-xl border border-border/70 bg-card p-4">
              <p className="text-xs font-semibold text-muted-foreground mb-3">단계별 건수</p>
              <ul className="space-y-2">
                {stageCounts.map(({ stage, count }) => (
                  <li key={stage}>
                    <button
                      type="button"
                      aria-label={`${stage} ${count}건 목록 보기`}
                      className="w-full grid grid-cols-[7.5rem_1fr_2.5rem] items-center gap-3 text-left rounded-md hover:bg-muted/60 px-1 py-0.5"
                      onClick={() => setParams((prev) => {
                        const next = new URLSearchParams(prev);
                        next.set('view', 'list'); next.set('stage', stage);
                        return next;
                      })}
                    >
                      <span className="text-sm font-medium truncate">{stage}</span>
                      <span className="h-3 rounded-full bg-muted overflow-hidden">
                        <span className={cn('block h-full rounded-full', stageBarClass(stage))} style={{ width: `${(count / maxCount) * 100}%` }} />
                      </span>
                      <span className="text-sm font-bold tabular-nums text-right">{count}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </section>}

          <Tabs value={view} onValueChange={(v) => setParam('view', v === 'schedule' ? null : v)}>
            <TabsList>
              <TabsTrigger value="schedule">일정</TabsTrigger>
              <TabsTrigger value="board">상품×채널</TabsTrigger>
              <TabsTrigger value="list">목록</TabsTrigger>
            </TabsList>

            <TabsContent value="schedule" className="mt-4">
              <ScheduleTab
                projects={projects}
                canManage={canManage}
                api={scheduleApi}
                onEdit={(schedule) => setEditor({ schedule })}
                onCreate={(defaults) => setEditor({ defaults })}
                onFill={() => setFillFor('')}
                onOpenProject={(id) => setParam('id', id)}
                onToggleVisibility={(project) => requestVisibility(project, !project.is_visible)}
                onCopy={startCopy}
              />
            </TabsContent>

            <TabsContent value="board" className="mt-4 space-y-2">
              {canManage && projects.length > 0 && <p className="text-xs text-muted-foreground">{VISIBILITY_HINT}. 상품 행의 버튼은 그 상품의 모든 채널 건을 한 번에 바꿉니다.</p>}
              {projects.length === 0 ? (
                <EmptyState icon={MonitorPlay} title="등록된 방송 건이 없습니다" />
              ) : (
                <div className="rounded-xl border border-border/70 bg-card overflow-x-auto" role="region" aria-label="상품×채널 표" tabIndex={0}>
                  <table className="w-full text-sm border-collapse">
                    <thead>
                      <tr className="bg-muted/50">
                        <th scope="col" className="sticky left-0 z-10 bg-muted text-left font-semibold px-3 py-2.5 min-w-[12rem] sm:min-w-[14rem] border-b border-border/70">상품</th>
                        {matrix.channels.map((c) => (
                          <th key={c} scope="col" className="text-left font-semibold px-3 py-2.5 min-w-[9.5rem] border-b border-l border-border/70 align-bottom">{c}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {matrix.products.map((product) => {
                        const brand = projects.find((p) => p.product === product)?.brand;
                        return (
                          <tr key={product} className="border-b border-border/60 last:border-0">
                            <th scope="row" className="sticky left-0 z-10 bg-card text-left px-3 py-2.5 align-top font-semibold">
                              {product}
                              {brand && <span className="block text-xs font-normal text-muted-foreground mt-0.5">{brand}</span>}
                              {canManage && (() => {
                                const items = projects.filter((x) => x.product === product);
                                const state = visibilityState(items);
                                return (
                                  <span className="mt-1.5 flex flex-wrap items-center gap-1.5 font-normal">
                                    <span className={cn(
                                      'rounded border px-1 text-[11px] font-semibold',
                                      state === 'visible' ? 'border-border text-muted-foreground' : 'border-border bg-muted text-foreground',
                                    )}>{VISIBILITY_LABEL[state]}</span>
                                    {state !== 'visible' && (
                                      <VisibilityButton visible={false} label={product}
                                        onClick={() => setBulk({ label: product, targets: items, visible: true })} />
                                    )}
                                    {state !== 'hidden' && (
                                      <VisibilityButton visible label={product}
                                        onClick={() => setBulk({ label: product, targets: items, visible: false })} />
                                    )}
                                    <CopyChannelButton
                                      label={product}
                                      onClick={() => (items.length > 1 ? setCopyPick({ product, items }) : startCopy(items[0]))}
                                    />
                                  </span>
                                );
                              })()}
                            </th>
                            {matrix.channels.map((channel) => (
                              <td key={channel} className="px-2 py-2 align-top border-l border-border/60">
                                <div className="flex flex-col gap-1.5">
                                  {matrix.cell(product, channel).map((p) => (
                                    <button
                                      key={p.id}
                                      type="button"
                                      aria-label={`${p.id} ${p.product} ${p.channel} ${p.broadcast_type ?? ''} ${p.stage} 상세 보기`}
                                      onClick={() => setParam('id', p.id)}
                                      className={cn(
                                        'text-left rounded-lg px-1.5 py-1 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                                        selectedId === p.id && 'bg-muted',
                                      )}
                                    >
                                      <span className={cn('inline-flex flex-wrap items-center gap-1', !p.is_visible && 'opacity-60')}><StageBadge stage={p.stage} /></span>
                                      {!p.is_visible && <HiddenTag className="ml-1" />}
                                      <span className="block text-[11px] text-muted-foreground mt-1 leading-tight">
                                        {p.id}{p.broadcast_type ? ` · ${p.broadcast_type}` : ''}
                                      </span>
                                    </button>
                                  ))}
                                </div>
                              </td>
                            ))}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </TabsContent>

            <TabsContent value="list" className="mt-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2">
                {filterSelect('corp', '법인', corps)}
                {filterSelect('channel', '채널', channels)}
                {filterSelect('stage', '단계', BROADCAST_STAGES)}
                {canManage && (
                  <Select value={filters.visibility || ALL} onValueChange={(v) => setParam('vis', v === ALL ? null : v)}>
                    <SelectTrigger className="w-full sm:w-36" aria-label="공개 상태 필터"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value={ALL}>공개 상태 전체</SelectItem>
                      <SelectItem value="visible">공개</SelectItem>
                      <SelectItem value="hidden">숨김</SelectItem>
                    </SelectContent>
                  </Select>
                )}
                <div className="relative flex-1 min-w-[12rem]">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" aria-hidden />
                  <Input
                    aria-label="방송 건 검색"
                    placeholder="상품, 채널, 담당, 진행 내용 검색"
                    className="pl-9"
                    value={filters.q}
                    onChange={(e) => setParam('q', e.target.value || null)}
                  />
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                {filtered.length}건 / 전체 {projects.length}건{canManage && ` · ${VISIBILITY_HINT}`}
              </p>
              {canManage && pickedProjects.length > 0 && (
                <div role="toolbar" aria-label="선택한 방송 건 일괄 처리" className="flex flex-wrap items-center gap-2 rounded-xl border border-border/70 bg-card px-3 py-2">
                  <span className="text-sm font-semibold mr-1">{pickedProjects.length}건 선택</span>
                  <Button size="sm" variant="outline" onClick={() => setBulk({ label: '선택한 방송', targets: pickedProjects, visible: true })}>
                    <Eye className="h-4 w-4 mr-1.5" />다시 보이기
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setBulk({ label: '선택한 방송', targets: pickedProjects, visible: false })}>
                    <EyeOff className="h-4 w-4 mr-1.5" />숨기기
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setPicked(new Set())}>선택 해제</Button>
                </div>
              )}
              {filtered.length === 0 ? (
                <EmptyState icon={Search} title="조건에 맞는 방송 건이 없습니다" />
              ) : (
                <div className="rounded-xl border border-border/70 bg-card overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        {canManage && (
                          <TableHead className="w-10">
                            <Checkbox
                              aria-label="현재 목록 전체 선택"
                              checked={allFilteredPicked}
                              onCheckedChange={(on) => setPicked((prev) => {
                                const next = new Set(prev);
                                filtered.forEach((p) => { if (on) next.add(p.id); else next.delete(p.id); });
                                return next;
                              })}
                            />
                          </TableHead>
                        )}
                        {canManage && <TableHead className="min-w-[8.5rem]">공개 여부 · 복사</TableHead>}
                        <TableHead className="min-w-[8rem]">홈쇼핑사</TableHead>
                        <TableHead className="min-w-[11rem]">상품</TableHead>
                        <TableHead className="w-14">ID</TableHead>
                        <TableHead className="min-w-[7rem]">법인</TableHead>
                        <TableHead className="min-w-[7rem]">단계</TableHead>
                        <TableHead className="text-right min-w-[6rem]">판매가</TableHead>
                        <TableHead className="min-w-[14rem]">다음 할 일</TableHead>
                        <TableHead className="min-w-[6.5rem]">업데이트</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filtered.map((p) => (
                        <TableRow
                          key={p.id}
                          tabIndex={0}
                          aria-label={`${p.id} ${p.product} ${p.channel} 상세 보기`}
                          className={cn('cursor-pointer', selectedId === p.id && 'bg-muted/60', !p.is_visible && '[&>td:not([data-keep])]:opacity-50')}
                          onClick={() => setParam('id', p.id)}
                          onKeyDown={(e) => { if (e.key === 'Enter') setParam('id', p.id); }}
                        >
                          {canManage && (
                            <TableCell data-keep onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                              <Checkbox aria-label={`${p.id} 선택`} checked={picked.has(p.id)} onCheckedChange={(on) => togglePick(p.id, on === true)} />
                            </TableCell>
                          )}
                          {canManage && (
                            <TableCell data-keep onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                              <span className="flex flex-col items-start gap-1">
                                {!p.is_visible && <HiddenTag />}
                                <VisibilityButton visible={p.is_visible} label={`${p.id} ${p.product} ${p.channel}`}
                                  onClick={() => requestVisibility(p, !p.is_visible)} />
                                <CopyChannelButton label={`${p.id} ${p.product} ${p.channel}`} onClick={() => startCopy(p)} />
                              </span>
                            </TableCell>
                          )}
                          <TableCell>
                            <span className="font-semibold">{p.channel}</span>
                            {p.broadcast_type && <span className="block text-xs text-muted-foreground">{p.broadcast_type}</span>}
                          </TableCell>
                          <TableCell>
                            <span className="font-semibold">{p.product}</span>
                            {p.brand && <span className="block text-xs text-muted-foreground">{p.brand}</span>}
                          </TableCell>
                          <TableCell className="font-mono text-xs text-muted-foreground">{p.id}</TableCell>
                          <TableCell>{p.corp}</TableCell>
                          <TableCell><StageBadge stage={p.stage} /></TableCell>
                          <TableCell className="text-right tabular-nums">{formatBroadcastPrice(p.price)}</TableCell>
                          <TableCell className="text-sm text-muted-foreground"><span className="line-clamp-2">{p.next_action ?? '-'}</span></TableCell>
                          <TableCell className="text-xs text-muted-foreground whitespace-nowrap">{p.updated_on ?? '-'}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </TabsContent>
          </Tabs>
        </>
      )}

      <BroadcastDetailSheet
        project={selected}
        docs={selected ? docs.filter((d) => d.project_id === selected.id) : []}
        allDocIds={(docsQuery.data ?? []).map((d) => d.id)}
        canManage={canManage}
        docsError={docsQuery.isError}
        docsLoading={docsQuery.isLoading}
        onRetryDocs={() => docsQuery.refetch()}
        schedules={selected ? scheduleApi.schedules.filter((s) => s.project_id === selected.id) : []}
        staff={scheduleApi.staff}
        onEditSchedule={(schedule) => setEditor({ schedule })}
        onAddSchedule={(project_id) => setEditor({ defaults: { project_id } })}
        onFillSchedule={(project_id) => setFillFor(project_id)}
        onClose={() => setParam('id', null)}
        onEdit={(project) => setForm({ open: true, project, copyFrom: null })}
        onCopy={startCopy}
        copyNotice={selected && copied?.id === selected.id ? { onUndo: undoCopy, onShowAll: showAllTimeline, undoing: undoingCopy } : undefined}
        onToggleVisible={requestVisibility}
        onUndoVisible={selected && undoHere?.items.some((i) => i.id === selected.id) ? visibility.undoChange : undefined}
      />
      <BroadcastProjectForm
        open={form.open}
        onOpenChange={(open) => setForm((s) => ({ ...s, open }))}
        project={form.project}
        projects={projects}
        onSaved={(id) => setParam('id', id)}
        copyFrom={canManage ? form.copyFrom ?? null : null}
        copyDocs={form.copyFrom ? (docsQuery.data ?? []).filter((d) => d.project_id === form.copyFrom!.id) : []}
        copyDocsReady={!docsQuery.isError && !docsQuery.isLoading}
        onCopied={setCopied}
      />
      <ScheduleEditDialog state={editor} onClose={() => setEditor(null)} projects={projects} canManage={canManage} api={scheduleApi} />
      {canManage && <PrepFillDialog projectId={fillFor} onClose={() => setFillFor(null)} projects={projects} api={scheduleApi} />}
      <ScheduleOverlays api={scheduleApi} />

      {canManage && (undoHere || copied) && (
        <div className="fixed bottom-20 md:bottom-24 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-xl flex flex-col gap-2">
          {copied && (
            <div role="status" aria-label="채널 추가 복사 저장 알림" className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-border bg-card px-4 py-3 shadow-lg">
              <p className="text-sm flex-1 min-w-0 basis-56">
                {copied.id} {copied.product} ({copied.channel}) 건을 추가했습니다{copied.docCount > 0 ? ` · 자료 ${copied.docCount}건 복사` : ''}.
                <span className="block text-xs text-muted-foreground mt-0.5">타임라인에서는 전체 보기에서 확인하세요.</span>
              </p>
              <Button size="sm" variant="outline" onClick={showAllTimeline}><CalendarClock className="h-4 w-4 mr-1.5" />전체 보기로 이동</Button>
              <Button size="sm" variant="outline" disabled={undoingCopy} onClick={undoCopy}><Undo2 className="h-4 w-4 mr-1.5" />되돌리기</Button>
              <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0" aria-label="채널 추가 복사 안내 닫기" onClick={() => setCopied(null)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
          )}
          {undoHere && (
            <div role="status" className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 shadow-lg">
              <p className="text-sm flex-1 min-w-0">{undoHere.message}</p>
              <Button size="sm" variant="outline" onClick={visibility.undoChange}><Undo2 className="h-4 w-4 mr-1.5" />되돌리기</Button>
              <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0" aria-label="공개 여부 되돌리기 안내 닫기" onClick={visibility.dismissUndo}>
                <X className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>
      )}

      <Dialog open={!!copyPick} onOpenChange={(open) => { if (!open) setCopyPick(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>복사할 건 선택</DialogTitle>
            <DialogDescription>
              {copyPick?.product}은(는) 방송 건이 {copyPick?.items.length}개입니다. 채널을 추가할 때 바탕으로 삼을 건을 고르세요.
            </DialogDescription>
          </DialogHeader>
          <ul className="max-h-72 overflow-y-auto rounded-lg border border-border/70 divide-y divide-border/60 text-sm">
            {copyPick?.items.map((x) => (
              <li key={x.id}>
                <button
                  type="button"
                  aria-label={`${x.id} ${x.channel} 건 복사`}
                  onClick={() => startCopy(x)}
                  className="w-full text-left px-3 py-2 flex flex-wrap items-center gap-x-2 gap-y-1 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                >
                  <span className="font-mono text-xs text-muted-foreground">{x.id}</span>
                  <span className="font-medium">{x.channel}{x.broadcast_type ? ` · ${x.broadcast_type}` : ''}</span>
                  <StageBadge stage={x.stage} />
                  {!x.is_visible && <HiddenTag />}
                </button>
              </li>
            ))}
          </ul>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setCopyPick(null)}>취소</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!choice} onOpenChange={(open) => { if (!open) setChoice(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{choice?.visible ? '다시 보이기' : '숨기기'} 범위 선택</DialogTitle>
            <DialogDescription>
              {choice?.project.product}은(는) 방송 건이 여러 개입니다. {choice?.visible ? '다시 보이게 할' : '숨길'} 범위를 고르세요.
              {!choice?.visible && ` ${VISIBILITY_HINT}.`}
            </DialogDescription>
          </DialogHeader>
          <ul className="max-h-48 overflow-y-auto rounded-lg border border-border/70 divide-y divide-border/60 text-sm">
            {choice?.all.map((x) => (
              <li key={x.id} className={cn('px-3 py-1.5', x.id === choice.project.id && 'bg-muted font-semibold')}>
                <span className="font-mono text-xs text-muted-foreground mr-2">{x.id}</span>
                {x.channel}{x.broadcast_type ? ` · ${x.broadcast_type}` : ''}
                {x.id === choice.project.id && <span className="ml-2 text-xs text-muted-foreground">누른 건</span>}
              </li>
            ))}
          </ul>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button variant="ghost" onClick={() => setChoice(null)}>취소</Button>
            <Button variant="outline" onClick={() => { if (choice) visibility.setVisibility([choice.project], choice.visible); setChoice(null); }}>
              이 채널만
            </Button>
            <Button onClick={() => { if (choice) visibility.setVisibility(choice.all, choice.visible); setChoice(null); }}>
              이 상품 전체({choice?.all.length}건)
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!bulk} onOpenChange={(open) => { if (!open) setBulk(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{bulk?.visible ? '전체 공개로 바꾸기' : '숨김으로 바꾸기'}</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2 text-sm text-muted-foreground">
                {bulkTargets.length === 0 ? (
                  <p>{bulk?.label} {bulk?.targets.length}건은 이미 모두 {bulk?.visible ? '전체 공개' : '숨김'} 상태입니다.</p>
                ) : (
                  <>
                    <p>
                      {bulk?.label} <strong className="text-foreground">{bulkTargets.length}건</strong>을 {bulk?.visible ? '전체 공개' : '숨김'}(으)로 바꿉니다.
                      {bulk?.visible ? ' 모든 직원에게 보입니다.' : ' 숨긴 건은 연결된 일정·자료와 함께 관리자에게만 보입니다.'}
                    </p>
                    <ul className="max-h-48 overflow-y-auto rounded-lg border border-border/70 divide-y divide-border/60 text-foreground">
                      {bulkTargets.map((p) => (
                        <li key={p.id} className="px-3 py-1.5">
                          <span className="font-mono text-xs text-muted-foreground mr-2">{p.id}</span>
                          {p.product} · {p.channel}{p.broadcast_type ? ` · ${p.broadcast_type}` : ''}
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>취소</AlertDialogCancel>
            <AlertDialogAction
              disabled={bulkTargets.length === 0}
              onClick={() => { if (bulk) { visibility.setVisibility(bulk.targets, bulk.visible); setPicked(new Set()); } setBulk(null); }}
            >
              {bulkTargets.length}건 {bulk?.visible ? '전체 공개' : '숨김'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
