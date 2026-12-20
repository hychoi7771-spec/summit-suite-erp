import { Button } from '@/components/ui/button';
import { isStaleTask } from '@/lib/taskBuckets';
import { Card, CardContent } from '@/components/ui/card';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Pencil, Repeat, Trash2, ChevronLeft, ChevronRight, Calendar, Palette, FolderKanban, FileText, Flag } from 'lucide-react';
import type { TaskCategory } from './types';

interface TaskBoardCardProps {
  task: any;
  assignee?: any;
  category?: TaskCategory;
  toggles: { compact: boolean; hideDone?: boolean; myOnly?: boolean; overdueOnly?: boolean };
  selectedProject: string;
  onClick: () => void;
  onEdit: (task: any, e?: React.MouseEvent) => void;
  onDelete: (taskId: string, e: React.MouseEvent) => void;
  onQuickStatusChange: (taskId: string, currentStatus: string, direction: 'prev' | 'next', e: React.MouseEvent) => void;
  getDaysLeft: (dueDate: string | null) => number | null;
  isOngoingTask: (task: any) => boolean;
  ONGOING_TAG: string;
  statusOrder: string[];
  statusLabels: Record<string, string>;
  canEdit: boolean;
  /** 이 업무 내용으로 반복 템플릿 창을 연다 */
  onMakeRepeat?: (task: any) => void;
}

export default function TaskBoardCard({
  task,
  assignee,
  category,
  toggles,
  selectedProject,
  onClick,
  onEdit,
  onDelete,
  onQuickStatusChange,
  getDaysLeft,
  isOngoingTask,
  ONGOING_TAG,
  statusOrder,
  statusLabels,
  canEdit,
  onMakeRepeat,
}: TaskBoardCardProps) {
  const isDesign = task.is_design_request;
  const daysLeft = getDaysLeft(task.due_date);
  const isOverdue = daysLeft !== null && daysLeft < 0 && task.status !== 'done';
  const currentStatusIdx = statusOrder.indexOf(task.status);

  return (
    <Card
      onClick={onClick}
      className={`group relative transition-all cursor-grab active:cursor-grabbing overflow-hidden ${isDesign ? 'border-l-2 border-l-primary' : ''} ${isOverdue ? 'border-l-2 border-l-destructive' : ''}`}
    >
      {category && <div className="absolute left-0 top-0 bottom-0 w-1 bg-primary/30" />}
      <CardContent className={toggles.compact ? 'p-2 pl-3 space-y-1' : 'p-3 pl-4 space-y-2'}>
        <div className="flex items-start justify-between gap-1">
          <div className="flex items-center gap-1.5 flex-1 min-w-0">
            {task.priority === 'urgent' && <Flag className="h-3.5 w-3.5 text-foreground shrink-0" aria-label="긴급" />}
            {task.priority === 'high' && <Flag className="h-3.5 w-3.5 text-muted-foreground shrink-0" aria-label="높음" />}

            {isDesign && <Palette className="h-3.5 w-3.5 text-primary shrink-0" />}
            <p className="text-sm font-medium leading-snug truncate">{task.title}</p>
          </div>
          <div className="flex items-center gap-0.5 shrink-0">
            {onMakeRepeat && !isDesign && (
              <Button variant="ghost" onClick={(e) => { e.stopPropagation(); onMakeRepeat(task); }} size="icon" className="h-11 w-11 md:h-8 md:w-8 p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors" title="반복 업무로 만들기" aria-label="반복 업무로 만들기">
                <Repeat className="h-3 w-3" />
              </Button>
            )}
            {canEdit && (
              <>
                <Button variant="ghost" onClick={(e) => onEdit(task, e)} size="icon" className="h-11 w-11 md:h-8 md:w-8 p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors" title="수정">
                  <Pencil className="h-3 w-3" />
                </Button>
                <Button variant="ghost" onClick={(e) => onDelete(task.id, e)} size="icon" className="h-11 w-11 md:h-8 md:w-8 p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors" title="삭제">
                  <Trash2 className="h-3 w-3" />
                </Button>
              </>
            )}
          </div>
        </div>

        {isStaleTask(task) && <p className="text-xs text-muted-foreground">30일 넘게 변경 없음</p>}
        {!toggles.compact && task.description && (
          <p className="text-[11px] text-muted-foreground line-clamp-2">{task.description}</p>
        )}

        {isDesign && Array.isArray(task.attachments) && task.attachments.filter((u: string) => /\.(png|jpe?g|gif|webp|svg|bmp|avif)(\?|$)/i.test(u)).length > 0 && (
          <div className="flex gap-1 overflow-hidden">
            {task.attachments
              .filter((u: string) => /\.(png|jpe?g|gif|webp|svg|bmp|avif)(\?|$)/i.test(u))
              .slice(0, 3)
              .map((url: string, i: number) => (
                <img key={i} src={url} alt="" className="h-12 w-12 object-cover rounded border bg-muted shrink-0" loading="lazy" />
              ))}
            {task.attachments.filter((u: string) => /\.(png|jpe?g|gif|webp|svg|bmp|avif)(\?|$)/i.test(u)).length > 3 && (
              <div className="h-12 w-12 rounded border bg-muted flex items-center justify-center text-[10px] text-muted-foreground shrink-0">
                +{task.attachments.filter((u: string) => /\.(png|jpe?g|gif|webp|svg|bmp|avif)(\?|$)/i.test(u)).length - 3}
              </div>
            )}
          </div>
        )}

        <div className="flex flex-wrap gap-1">
          {task.project_name && selectedProject === 'all' && (
            <Badge variant="outline" className="text-[10px] gap-0.5 bg-muted/50">
              <FolderKanban className="h-2.5 w-2.5" /> {task.project_name}
            </Badge>
          )}
          {isDesign && (
            <Badge variant="outline" className="text-[10px] gap-0.5 border-primary/30 text-primary">
              <Palette className="h-2.5 w-2.5" /> 디자인
            </Badge>
          )}
          {task.meeting_id && (
            <Badge variant="outline" className="text-[10px] gap-0.5">
              <FileText className="h-2.5 w-2.5" /> 회의록
            </Badge>
          )}
          {(task.tags || [])
            .filter((tag: string) => tag !== ONGOING_TAG)
            .slice(0, 2)
            .map((tag: string) => (
              <span key={tag} className="text-[10px] bg-muted text-muted-foreground px-1.5 py-0.5 rounded">{tag}</span>
            ))}
        </div>

        <div className="flex items-center justify-between pt-1 border-t border-border/40">
          {assignee ? (
            <div className="flex items-center gap-1.5">
              <Avatar className="h-5 w-5">
                <AvatarFallback className="bg-primary/80 text-primary-foreground text-[9px]">{assignee.avatar}</AvatarFallback>
              </Avatar>
              <span className="text-[11px] text-muted-foreground">{assignee.name_kr}</span>
            </div>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-1">
            {currentStatusIdx > 0 && (
              <Button variant="ghost"
                onClick={(e) => onQuickStatusChange(task.id, task.status, 'prev', e)}
                size="icon" className="h-11 w-11 md:h-8 md:w-8 p-0.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                title={statusLabels[statusOrder[currentStatusIdx - 1]]}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </Button>
            )}
            {currentStatusIdx >= 0 && currentStatusIdx < statusOrder.length - 1 && (
              <Button variant="ghost"
                onClick={(e) => onQuickStatusChange(task.id, task.status, 'next', e)}
                size="icon" className={`h-11 w-11 md:h-8 md:w-8 p-0.5 rounded transition-colors ${
                  currentStatusIdx === statusOrder.length - 2
                    ? 'hover:bg-muted text-primary hover:text-foreground'
                    : 'hover:bg-muted text-muted-foreground hover:text-foreground'
                }`}
                title={statusLabels[statusOrder[currentStatusIdx + 1]]}
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            )}
            {isOngoingTask(task) && task.status !== 'done' ? (
              <Badge variant="outline" className="text-[10px] px-1.5 py-0 bg-primary/10 text-primary border-primary/20">
                <Calendar className="h-2.5 w-2.5 mr-0.5" /> 상시
              </Badge>
            ) : isOngoingTask(task) && task.status === 'done' ? (
              <Badge variant="outline" className="text-[10px] px-1.5 py-0 bg-success/10 text-success border-success/20">
                <Calendar className="h-2.5 w-2.5 mr-0.5" /> 종결
              </Badge>
            ) : daysLeft !== null && task.status === 'done' ? (
              <Badge variant="outline" className="text-[10px] px-1.5 py-0 bg-success/10 text-success border-success/20">
                <Calendar className="h-2.5 w-2.5 mr-0.5" /> 완료
              </Badge>
            ) : daysLeft !== null ? (
              <Badge
                variant={daysLeft < 0 ? 'destructive' : 'outline'}
                className={`text-[10px] px-1.5 py-0 ${
                  daysLeft === 0
                    ? 'bg-primary/10 text-foreground border-primary/30'
                    : daysLeft > 0 && daysLeft <= 3
                    ? 'bg-muted text-muted-foreground border-border'
                    : ''
                }`}
              >
                <Calendar className="h-2.5 w-2.5 mr-0.5" />
                {daysLeft < 0 ? `${Math.abs(daysLeft)}일 초과` : daysLeft === 0 ? 'D-DAY' : `D-${daysLeft}`}
              </Badge>
            ) : null}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
