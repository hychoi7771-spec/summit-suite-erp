import { Button } from '@/components/ui/button';
import { DragDropContext, Droppable, Draggable, DropResult } from '@hello-pangea/dnd';
import { Archive } from 'lucide-react';
import TaskBoardCard from './TaskBoardCard';
import {
  ONGOING_TAG, RECENT_DONE_DAYS, STATUS_LABELS, STATUS_ORDER, getDaysLeft, isOngoingTask, type TaskStatus,
} from '@/lib/taskBuckets';
import type { BoardToggles, TaskCategory } from './types';

const COLUMNS: TaskStatus[] = ['todo', 'in-progress', 'review', 'done', 'scheduled'];

interface Props {
  /** 필터가 적용된 미완료 전체 + 최근 14일 완료 */
  tasks: any[];
  profiles: any[];
  categories: TaskCategory[];
  toggles: BoardToggles;
  /** 완료 업무 전체 건수(count 쿼리 결과). 아직 모르면 null */
  doneTotal: number | null;
  canEdit: (task: any) => boolean;
  onOpen: (task: any) => void;
  onEdit: (task: any, e?: React.MouseEvent) => void;
  onDelete: (taskId: string, e: React.MouseEvent) => void;
  onMove: (task: any, status: TaskStatus) => void;
  onQuickStatus: (task: any, status: TaskStatus) => void;
  onOpenArchive: () => void;
  onMakeRepeat: (task: any) => void;
}

export default function BoardTab({
  tasks, profiles, categories, toggles, doneTotal, canEdit, onOpen, onEdit, onDelete, onMove, onQuickStatus, onOpenArchive, onMakeRepeat,
}: Props) {
  const handleDragEnd = (result: DropResult) => {
    const { destination, source, draggableId } = result;
    if (!destination) return;
    if (destination.droppableId === source.droppableId) return;
    const task = tasks.find(t => t.id === draggableId);
    if (task) onMove(task, destination.droppableId as TaskStatus);
  };

  const quick = (taskId: string, current: string, direction: 'prev' | 'next', e: React.MouseEvent) => {
    e.stopPropagation();
    const idx = STATUS_ORDER.indexOf(current as TaskStatus);
    const next = STATUS_ORDER[direction === 'next' ? idx + 1 : idx - 1];
    const task = tasks.find(t => t.id === taskId);
    if (task && next) onQuickStatus(task, next);
  };

  const columns = toggles.hideDone ? COLUMNS.filter(s => s !== 'done') : COLUMNS;

  return (
    <DragDropContext onDragEnd={handleDragEnd}>
      <div className="-mx-4 snap-x snap-mandatory overflow-x-auto px-4 pb-4 md:mx-0 md:snap-none md:px-0">
        <div className="flex min-w-max gap-3">
          {columns.map(status => {
            const colTasks = tasks.filter(t => t.status === status);
            return (
              <div key={status} className="w-[86vw] max-w-[320px] shrink-0 snap-start md:w-[280px]">
                <div className="mb-2 flex items-center justify-between rounded-lg bg-muted px-3 py-2">
                  <div className="flex items-baseline gap-2">
                    <h3 className="text-sm font-bold">{STATUS_LABELS[status]}</h3>
                    {status === 'done' && <span className="text-[11px] text-muted-foreground">최근 {RECENT_DONE_DAYS}일</span>}
                  </div>
                  <span className="rounded-full bg-background px-2 py-0.5 text-xs font-bold tabular-nums text-foreground">{colTasks.length}</span>
                </div>
                <Droppable droppableId={status}>
                  {(provided, snapshot) => (
                    <div
                      ref={provided.innerRef}
                      {...provided.droppableProps}
                      className={`min-h-[120px] space-y-2 rounded-lg border border-dashed p-1.5 transition-colors ${snapshot.isDraggingOver ? 'border-primary/40 bg-primary/5' : 'border-transparent bg-muted/30'}`}
                    >
                      {colTasks.map((task, index) => (
                        <Draggable key={task.id} draggableId={task.id} index={index}>
                          {(dp) => (
                            <div ref={dp.innerRef} {...dp.draggableProps} {...dp.dragHandleProps}>
                              <TaskBoardCard
                                task={task}
                                assignee={profiles.find(p => p.id === task.assignee_id)}
                                category={categories.find(c => c.id === task.category_id)}
                                toggles={toggles}
                                selectedProject="all"
                                onClick={() => onOpen(task)}
                                onEdit={onEdit}
                                onDelete={onDelete}
                                onQuickStatusChange={quick}
                                getDaysLeft={getDaysLeft}
                                isOngoingTask={isOngoingTask}
                                ONGOING_TAG={ONGOING_TAG}
                                statusOrder={STATUS_ORDER}
                                statusLabels={STATUS_LABELS}
                                canEdit={canEdit(task)}
                                onMakeRepeat={onMakeRepeat}
                              />
                            </div>
                          )}
                        </Draggable>
                      ))}
                      {colTasks.length === 0 && (
                        <div className="flex items-center justify-center py-8 text-xs text-muted-foreground">업무 없음</div>
                      )}
                      {provided.placeholder}
                    </div>
                  )}
                </Droppable>
                {status === 'done' && (
                  <Button variant="ghost"
                    type="button"
                    onClick={onOpenArchive}
                    className="mt-2 flex min-h-11 w-full flex-col items-center justify-center gap-1 whitespace-normal rounded-lg border bg-card px-3 py-2 text-center text-xs font-medium text-muted-foreground hover:border-primary/50 hover:text-foreground"
                  >
                    <Archive className="h-3.5 w-3.5" />
                    이전 완료 업무는 보관함에서 보기
                    {doneTotal !== null && <span className="tabular-nums">· 완료 전체 {doneTotal.toLocaleString()}건</span>}
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </DragDropContext>
  );
}
