import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { MonitorPlay, Plus, Search } from 'lucide-react';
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
  canManageBroadcast, countByStage, filterBroadcastProjects, formatBroadcastPrice, isActiveStage, stageBarClass,
} from '@/lib/broadcast';
import { StageBadge } from '@/components/broadcast/StageBadge';
import { BroadcastDetailSheet } from '@/components/broadcast/BroadcastDetailSheet';
import { BroadcastProjectForm } from '@/components/broadcast/BroadcastProjectForm';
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
  const [form, setForm] = useState<{ open: boolean; project: BroadcastProject | null }>({ open: false, project: null });

  const [editor, setEditor] = useState<ScheduleEditorState>(null);
  const [fillFor, setFillFor] = useState<string | null>(null);
  const scheduleApi = useBroadcastSchedules();

  const viewParam = params.get('view');
  const view = viewParam === 'list' || viewParam === 'board' ? viewParam : 'schedule';
  const filters = {
    corp: params.get('corp') ?? '', channel: params.get('channel') ?? '',
    stage: params.get('stage') ?? '', q: params.get('q') ?? '',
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
  const filtered = useMemo(() => filterBroadcastProjects(projects, filters), [projects, filters.corp, filters.channel, filters.stage, filters.q]); // eslint-disable-line react-hooks/exhaustive-deps
  const selected = projects.find((p) => p.id === selectedId) ?? null;
  const corps = Array.from(new Set(projects.map((p) => p.corp)));
  const channels = Array.from(new Set(projects.map((p) => p.channel)));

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
          <Button onClick={() => setForm({ open: true, project: null })}>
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
              />
            </TabsContent>

            <TabsContent value="board" className="mt-4">
              {projects.length === 0 ? (
                <EmptyState icon={MonitorPlay} title="등록된 방송 건이 없습니다" />
              ) : (
                <div className="rounded-xl border border-border/70 bg-card overflow-x-auto" role="region" aria-label="상품×채널 표" tabIndex={0}>
                  <table className="w-full text-sm border-collapse">
                    <thead>
                      <tr className="bg-muted/50">
                        <th scope="col" className="sticky left-0 z-10 bg-muted text-left font-semibold px-3 py-2.5 min-w-[11rem] border-b border-border/70">상품</th>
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
                                      <StageBadge stage={p.stage} />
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
              <p className="text-xs text-muted-foreground">{filtered.length}건 / 전체 {projects.length}건</p>
              {filtered.length === 0 ? (
                <EmptyState icon={Search} title="조건에 맞는 방송 건이 없습니다" />
              ) : (
                <div className="rounded-xl border border-border/70 bg-card overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-14">ID</TableHead>
                        <TableHead className="min-w-[7rem]">법인</TableHead>
                        <TableHead className="min-w-[11rem]">상품</TableHead>
                        <TableHead className="min-w-[8rem]">채널</TableHead>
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
                          className={cn('cursor-pointer', selectedId === p.id && 'bg-muted/60')}
                          onClick={() => setParam('id', p.id)}
                          onKeyDown={(e) => { if (e.key === 'Enter') setParam('id', p.id); }}
                        >
                          <TableCell className="font-mono text-xs text-muted-foreground">{p.id}</TableCell>
                          <TableCell>{p.corp}</TableCell>
                          <TableCell>
                            <span className="font-semibold">{p.product}</span>
                            {p.brand && <span className="block text-xs text-muted-foreground">{p.brand}</span>}
                          </TableCell>
                          <TableCell>
                            {p.channel}
                            {p.broadcast_type && <span className="block text-xs text-muted-foreground">{p.broadcast_type}</span>}
                          </TableCell>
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
        onEdit={(project) => setForm({ open: true, project })}
      />
      <BroadcastProjectForm
        open={form.open}
        onOpenChange={(open) => setForm((s) => ({ ...s, open }))}
        project={form.project}
        projects={projects}
        onSaved={(id) => setParam('id', id)}
      />
      <ScheduleEditDialog state={editor} onClose={() => setEditor(null)} projects={projects} canManage={canManage} api={scheduleApi} />
      {canManage && <PrepFillDialog projectId={fillFor} onClose={() => setFillFor(null)} projects={projects} api={scheduleApi} />}
      <ScheduleOverlays api={scheduleApi} />
    </div>
  );
}
