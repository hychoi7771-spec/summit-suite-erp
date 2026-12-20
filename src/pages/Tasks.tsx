import { useCallback, useEffect, useMemo, useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Archive, CalendarDays, FolderKanban, GanttChartSquare, LayoutList, ListTodo, Sun, Users } from 'lucide-react';
import { PageHeader } from '@/components/shared/PageHeader';
import { PageSkeleton } from '@/components/shared/PageSkeleton';
import { useAuth } from '@/contexts/AuthContext';
import { useTasksData } from '@/hooks/useTasksData';
import { useTaskFilters } from '@/hooks/useTaskFilters';
import { RECENT_DONE_DAYS, canManageTask, bucketTasks, isBoardTask, withOngoingTag, isStaleTask, type TaskStatus, type TodayBucket } from '@/lib/taskBuckets';
import DesignRequestDialog from '@/components/tasks/DesignRequestDialog';
import DesignRequestDetail from '@/components/tasks/DesignRequestDetail';
import TaskExportDialog from '@/components/tasks/TaskExportDialog';
import TaskTemplateDialog from '@/components/tasks/TaskTemplateDialog';
import TaskDetailDialog from '@/components/tasks/TaskDetailDialog';
import TaskListView from '@/components/tasks/TaskListView';
import CategoryManageDialog from '@/components/tasks/CategoryManageDialog';
import TaskCreateDialog from '@/components/tasks/TaskCreateDialog';
import TaskEditDialog from '@/components/tasks/TaskEditDialog';
import TaskSummaryBar from '@/components/tasks/TaskSummaryBar';
import TaskFilters from '@/components/tasks/TaskFilters';
import TodayTab from '@/components/tasks/TodayTab';
import BoardTab from '@/components/tasks/BoardTab';
import ArchiveTab from '@/components/tasks/ArchiveTab';
import { CalendarTab, GanttTab } from '@/components/tasks/PeriodTabs';
import { resolveTaskTab } from '@/lib/taskTabs';
import WeeklyMeetingTab from '@/components/tasks/WeeklyMeetingTab';
import { parseWeekParam } from '@/lib/weeklyMeeting';
import { fetchTaskById } from '@/lib/taskQueries';
import { templatePrefillFromTask, type TemplatePrefill } from '@/lib/taskRepeat';
import { useToast } from '@/hooks/use-toast';

export default function Tasks() {
  const { profile, userRole } = useAuth();
  const { toast } = useToast();
  const isAdmin = userRole === 'ceo' || userRole === 'general_director';
  const data = useTasksData();
  const { tasks, profiles, categories, products } = data;
  const filters = useTaskFilters({ profileId: profile?.id, profiles, categories });
  const { searchParams, setParam } = filters;

  // 탭은 주소에 둔다. ?assignee= 링크로 들어오면 기존처럼 보드를 먼저 보여준다.
  const activeTab = resolveTaskTab(searchParams);
  const setActiveTab = (t: string) => setParam('tab', t);
  const scope: 'mine' | 'team' = isAdmin && searchParams.get('scope') === 'team' ? 'team' : 'mine';
  const archiveMonth = searchParams.get('month') || '';

  const [taskDialogOpen, setTaskDialogOpen] = useState(false);
  const [templateOpen, setTemplateOpen] = useState(false);
  const [manageCategoriesOpen, setManageCategoriesOpen] = useState(false);
  const [selectedDesignTask, setSelectedDesignTask] = useState<any>(null);
  const [selectedTask, setSelectedTask] = useState<any>(null);
  const [editingTask, setEditingTask] = useState<any>(null);
  const [focus, setFocus] = useState<{ bucket: TodayBucket; at: number } | null>(null);
  const [templatePrefill, setTemplatePrefill] = useState<TemplatePrefill | null>(null);
  const weekStart = useMemo(() => parseWeekParam(searchParams.get('week')), [searchParams]);

  /** 업무 내용을 채운 채로 기존 템플릿·반복 창을 연다. 저장은 사용자가 한다. */
  const makeRepeat = useCallback((task: any) => {
    setSelectedTask(null);
    setEditingTask(null);
    setTemplatePrefill(templatePrefillFromTask(task));
    setTemplateOpen(true);
  }, []);

  // 수정/삭제는 본인 담당 업무 또는 관리자(대표/총괄이사)만 가능
  const canEditTask = useCallback(
    (task: any) => canManageTask(task, profile?.id, userRole),
    [userRole, profile],
  );

  /** 보드·리스트·오늘 탭 대상: 미완료 전체 + 최근 14일 완료 */
  const boardTasks = useMemo(() => tasks.filter(t => isBoardTask(t)), [tasks]);
  const activeTasks = useMemo(() => tasks.filter(t => t.status !== 'done'), [tasks]);
  const filteredBoardTasks = useMemo(() => boardTasks.filter(filters.matches), [boardTasks, filters.matches]);

  /** 오늘 탭: 기본은 본인 업무, 관리자가 '전체 팀'을 고르면 담당자 필터를 따른다 */
  const todayBuckets = useMemo(() => {
    const scoped = activeTasks.filter(t => {
      if (!filters.matchesBase(t)) return false;
      if (scope === 'team') return filters.matchesAssignee(t);
      return !!profile && t.assignee_id === profile.id;
    });
    return bucketTasks(scoped);
  }, [activeTasks, filters.matchesBase, filters.matchesAssignee, scope, profile]);

  const openTask = (task: any) => (task.is_design_request ? setSelectedDesignTask(task) : setEditingTask(task));
  const openDetail = (task: any) => (task.is_design_request ? setSelectedDesignTask(task) : setSelectedTask(task));

  // 알림에서 들어온 ?task= 링크: 해당 업무를 열고 주소에서 지운다
  const taskParam = searchParams.get('task');
  useEffect(() => {
    if (!taskParam || data.loading) return;
    let cancelled = false;
    (async () => {
      let row = tasks.find(t => t.id === taskParam) || null;
      if (!row) {
        try { row = await fetchTaskById(taskParam); } catch { row = null; }
      }
      if (cancelled) return;
      if (row) openDetail(row);
      else toast({ title: '업무를 찾을 수 없습니다', description: '삭제되었거나 볼 수 없는 업무입니다.' });
      setParam('task', null);
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taskParam, data.loading]);

  const handleDelete = async (taskId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('이 업무를 삭제하시겠습니까?')) return;
    const removed = await data.deleteTask(taskId);
    if (removed) setEditingTask(null);
  };

  const handleDueChange = (task: any, date: string) =>
    data.updateTask(
      task,
      { due_date: date, tags: withOngoingTag(task.tags, false) },
      { field: 'due_date', oldValue: task.due_date || null, newValue: date },
    );

  if (data.loading) return <PageSkeleton variant="board" />;

  if (data.error) {
    return (
      <div className="space-y-4">
        <PageHeader icon={ListTodo} title="업무 관리" tone="brand" />
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card p-4 text-sm">
          <span>업무를 불러오지 못했습니다.</span>
          <Button variant="outline" className="h-11 md:h-9" onClick={data.reload}>다시 시도</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 animate-fade-in">
      <PageHeader
        icon={ListTodo}
        title="업무 관리"
        description={undefined}
        tone="brand"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <TaskExportDialog profiles={profiles} categories={categories} />
            <TaskTemplateDialog profiles={profiles} categories={categories} onSuccess={data.reload} open={templateOpen} onOpenChange={setTemplateOpen} prefill={templatePrefill} onPrefillUsed={() => setTemplatePrefill(null)} />
            <DesignRequestDialog profiles={profiles} onSuccess={data.reload} />
            <TaskCreateDialog
              open={taskDialogOpen}
              onOpenChange={setTaskDialogOpen}
              tasks={tasks}
              profiles={profiles}
              categories={categories}
              products={products}
              onCreated={data.upsertLocal}
              onOpenTemplates={() => { setTaskDialogOpen(false); setTemplateOpen(true); }}
            />
          </div>
        }
      />

      <TaskSummaryBar
        scopeLabel={scope === 'team' ? '전체 팀' : '내 업무'}
        counts={{
          overdue: todayBuckets.overdue.length,
          today: todayBuckets.today.length,
          week: todayBuckets.week.length,
          stale: Object.values(todayBuckets).flat().filter(t => isStaleTask(t)).length,
        }}
        onSelect={bucket => { setActiveTab('today'); setParam('bucket', bucket); setFocus({ bucket, at: Date.now() }); }}
      />

      {activeTab !== 'weekly' && <TaskFilters
        filters={filters}
        activeTasks={activeTasks}
        categories={categories}
        profiles={profiles}
        isAdmin={isAdmin}
        onManageCategories={() => setManageCategoriesOpen(true)}
        showPanel={activeTab !== 'archive'}
        searchPlaceholder={activeTab === 'archive' ? '완료 업무 제목·설명 검색' : undefined}
      />}

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <div className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
          <TabsList className="h-auto w-max justify-start">
            {([
              ['today', '오늘', Sun],
              ['board', '보드', FolderKanban],
              ['list', '리스트', LayoutList],
              ['calendar', '캘린더', CalendarDays],
              ['gantt', '간트', GanttChartSquare],
              ['weekly', '주간회의', Users],
              ['archive', '완료 보관함', Archive],
            ] as const).map(([value, label, Icon]) => (
              <TabsTrigger key={value} value={value} className="min-h-11 shrink-0 gap-1.5 px-2 text-xs md:min-h-9 md:px-3 md:text-sm">
                <Icon className="hidden h-3.5 w-3.5 md:block" />{label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        <TabsContent value="today" className="mt-4">
          <TodayTab
            buckets={todayBuckets}
            profiles={profiles}
            categories={categories}
            isAdmin={isAdmin}
            scope={scope}
            onScopeChange={s => setParam('scope', s === 'team' ? 'team' : null)}
            canEdit={canEditTask}
            onOpen={openTask}
            onStatusChange={(task, status) => data.changeStatus(task, status)}
            onDueChange={handleDueChange}
            focus={focus}
            staleOnly={searchParams.get('bucket') === 'stale'}
            onShowAll={() => setParam('bucket', null)}
            onMakeRepeat={makeRepeat}
          />
        </TabsContent>

        <TabsContent value="board" className="mt-4">
          <BoardTab
            tasks={filteredBoardTasks}
            profiles={profiles}
            categories={categories}
            toggles={filters.toggles}
            doneTotal={data.doneTotal}
            canEdit={canEditTask}
            onOpen={openTask}
            onEdit={(task, e) => { e?.stopPropagation(); setEditingTask(task); }}
            onDelete={handleDelete}
            onMove={(task, status: TaskStatus) => data.updateTask(task, { status }, { field: 'status', oldValue: task.status, newValue: status })}
            onQuickStatus={(task, status: TaskStatus) => data.changeStatus(task, status)}
            onOpenArchive={() => setActiveTab('archive')}
            onMakeRepeat={makeRepeat}
          />
        </TabsContent>

        <TabsContent value="list" className="mt-4 space-y-2">
          <p className="text-xs text-muted-foreground">
            미완료 업무 전체와 최근 {RECENT_DONE_DAYS}일 완료 업무를 표시합니다.{' '}
            <Button variant="ghost" type="button" className="underline underline-offset-4 hover:text-foreground" onClick={() => setActiveTab('archive')}>
              이전 완료 업무는 보관함에서 보기
            </Button>
          </p>
          <TaskListView
            tasks={filters.toggles.hideDone ? filteredBoardTasks.filter(t => t.status !== 'done') : filteredBoardTasks}
            profiles={profiles}
            selectedProject="all"
            selectedCategory="all"
            onTaskClick={openDetail}
          />
        </TabsContent>

        <TabsContent value="calendar" className="mt-4">
          {activeTab === 'calendar' && <CalendarTab liveTasks={tasks} matches={filters.matches} onTaskClick={openDetail} />}
        </TabsContent>

        <TabsContent value="gantt" className="mt-4">
          {activeTab === 'gantt' && (
            <GanttTab liveTasks={tasks} matches={filters.matches} onTaskClick={openDetail} profiles={profiles} categories={categories} />
          )}
        </TabsContent>

        <TabsContent value="weekly" className="mt-4">
          {activeTab === 'weekly' && (
            <WeeklyMeetingTab
              liveTasks={tasks}
              profiles={profiles}
              categories={categories}
              isAdmin={isAdmin}
              profileId={profile?.id}
              weekStart={weekStart}
              onWeekChange={v => setParam('week', v)}
              onTaskClick={openDetail}
            />
          )}
        </TabsContent>

        <TabsContent value="archive" className="mt-4">
          {activeTab === 'archive' && (
            <ArchiveTab
              profiles={profiles}
              categories={categories}
              search={filters.debouncedSearch}
              assignee={filters.assignee}
              onAssigneeChange={filters.setAssignee}
              category={filters.category}
              onCategoryChange={filters.setCategory}
              month={archiveMonth}
              onMonthChange={v => setParam('month', v || null)}
              onOpen={openTask}
            />
          )}
        </TabsContent>
      </Tabs>

      {selectedDesignTask && (
        <DesignRequestDetail
          task={selectedDesignTask}
          assignee={profiles.find(p => p.id === selectedDesignTask.assignee_id)}
          open={!!selectedDesignTask}
          onOpenChange={open => !open && setSelectedDesignTask(null)}
        />
      )}

      <TaskDetailDialog
        task={selectedTask}
        profiles={profiles}
        allTasks={tasks}
        open={!!selectedTask}
        onOpenChange={open => !open && setSelectedTask(null)}
        onUpdate={row => { if (row) { data.upsertLocal(row); setSelectedTask(row); data.refreshServerViews(); } }}
        onMakeRepeat={makeRepeat}
      />

      <TaskEditDialog
        task={editingTask}
        canEdit={canEditTask(editingTask)}
        tasks={tasks}
        profiles={profiles}
        categories={categories}
        onClose={() => setEditingTask(null)}
        onSaved={row => { data.upsertLocal(row); data.refreshServerViews(); }}
        onShowDetail={setSelectedTask}
        onDelete={handleDelete}
        onMakeRepeat={makeRepeat}
      />

      <CategoryManageDialog
        open={manageCategoriesOpen}
        onOpenChange={setManageCategoriesOpen}
        categories={categories}
        onChange={data.reloadMeta}
      />
    </div>
  );
}
