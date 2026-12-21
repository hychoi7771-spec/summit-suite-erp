import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CalendarClock, Copy, ExternalLink, FolderOpen, ListPlus, Pencil, Plus, Trash2, Undo2 } from 'lucide-react';
import { VisibilityButton } from './VisibilityButton';
import { HiddenTag } from './HiddenTag';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import {
  BROADCAST_DOC_CATEGORIES, BroadcastDoc, BroadcastProject, VISIBILITY_HINT, formatBroadcastPrice, isSafeUrl,
} from '@/lib/broadcast';
import { BroadcastSchedule, formatScheduleTime, sortSchedules } from '@/lib/broadcastSchedule';
import { PREP_CHANNEL } from './schedule/PrepFillDialog';
import { StageBadge } from './StageBadge';
import { BroadcastDocForm } from './BroadcastDocForm';

interface Props {
  project: BroadcastProject | null;
  docs: BroadcastDoc[];
  allDocIds: string[];
  canManage: boolean;
  docsError?: boolean;
  docsLoading?: boolean;
  onRetryDocs?: () => void;
  schedules: BroadcastSchedule[];
  staff: { id: string; name: string }[];
  onEditSchedule: (s: BroadcastSchedule) => void;
  onAddSchedule: (projectId: string) => void;
  onFillSchedule: (projectId: string) => void;
  onClose: () => void;
  onEdit: (project: BroadcastProject) => void;
  onToggleVisible: (project: BroadcastProject, visible: boolean) => void;
  /** 방금 이 건의 공개 여부를 바꿨다면 되돌리기 */
  onUndoVisible?: () => void;
  /** 관리자만: 이 건을 복사해 다른 채널 건으로 추가 */
  onCopy: (project: BroadcastProject) => void;
  /** 방금 채널 추가 복사로 만든 건이면 안내와 되돌리기를 보인다 */
  copyNotice?: { onUndo: () => void; onShowAll: () => void; undoing: boolean };
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[5.5rem_1fr] gap-3 py-2 border-b border-border/60 last:border-0">
      <dt className="text-xs font-semibold text-muted-foreground pt-0.5">{label}</dt>
      <dd className="text-sm text-foreground whitespace-pre-wrap break-words">{children || <span className="text-muted-foreground">-</span>}</dd>
    </div>
  );
}

export function BroadcastDetailSheet({ project, docs, allDocIds, canManage, docsError, docsLoading, onRetryDocs, schedules, staff, onEditSchedule, onAddSchedule, onFillSchedule, onClose, onEdit, onToggleVisible, onUndoVisible, onCopy, copyNotice }: Props) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [docForm, setDocForm] = useState<{ open: boolean; doc: BroadcastDoc | null }>({ open: false, doc: null });
  const [confirm, setConfirm] = useState<{ kind: 'project' } | { kind: 'doc'; doc: BroadcastDoc } | null>(null);

  const remove = useMutation({
    mutationFn: async (target: NonNullable<typeof confirm>) => {
      const { error } = target.kind === 'project'
        ? await supabase.from('broadcast_projects').delete().eq('id', project!.id)
        : await supabase.from('broadcast_docs').delete().eq('id', target.doc.id);
      if (error) throw new Error(error.message);
      return target.kind;
    },
    onSuccess: (kind) => {
      queryClient.invalidateQueries({ queryKey: ['broadcast-docs'] });
      if (kind === 'project') {
        queryClient.invalidateQueries({ queryKey: ['broadcast-projects'] });
        onClose();
      }
      toast({ title: kind === 'project' ? '방송 건을 삭제했습니다' : '자료를 삭제했습니다' });
    },
    onError: (e: Error) => toast({ title: '삭제하지 못했습니다', description: e.message, variant: 'destructive' }),
  });

  const docsReady = !docsError && !docsLoading;

  return (
    <>
      <Sheet open={!!project} onOpenChange={(open) => { if (!open) onClose(); }}>
        <SheetContent side="right" className="w-full sm:max-w-xl overflow-y-auto">
          {project && (
            <div className="space-y-5">
              <SheetHeader className="text-left space-y-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-mono text-muted-foreground">{project.id}</span>
                  <StageBadge stage={project.stage} />
                  {canManage && !project.is_visible && <HiddenTag />}
                </div>
                <SheetTitle className="text-lg leading-snug">{project.channel} · {project.product}</SheetTitle>
                <SheetDescription>
                  {project.broadcast_type ? `방송유형 ${project.broadcast_type}` : '방송유형 미정'}
                </SheetDescription>
              </SheetHeader>

              {canManage && copyNotice && (
                <div role="status" className="rounded-xl border border-primary/40 bg-primary/5 px-4 py-3 space-y-2">
                  <p className="text-sm font-semibold">채널 추가 복사로 새로 만든 건입니다.</p>
                  <p className="text-xs text-muted-foreground">「1 기획」 단계라 타임라인 기본 보기에는 나오지 않을 수 있습니다. 타임라인에서는 전체 보기에서 확인하세요.</p>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" className="h-7" onClick={copyNotice.onShowAll}>
                      <CalendarClock className="h-4 w-4 mr-1.5" />타임라인 전체 보기로 이동
                    </Button>
                    <Button size="sm" variant="outline" className="h-7" disabled={copyNotice.undoing} onClick={copyNotice.onUndo}>
                      <Undo2 className="h-4 w-4 mr-1.5" />되돌리기
                    </Button>
                  </div>
                </div>
              )}

              {canManage && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-border/70 bg-card px-4 py-3">
                  <div className="min-w-0 flex-1 basis-40">
                    <p className="text-sm font-semibold">
                      공개 여부 <span className="font-medium text-muted-foreground">{project.is_visible ? '전체 공개' : '숨김'}</span>
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {project.is_visible ? `${VISIBILITY_HINT}.` : '연결된 일정·자료와 함께 관리자에게만 보입니다.'}
                    </p>
                  </div>
                  {onUndoVisible && (
                    <Button size="sm" variant="outline" className="h-7" onClick={onUndoVisible}><Undo2 className="h-4 w-4 mr-1.5" />되돌리기</Button>
                  )}
                  <VisibilityButton
                    visible={project.is_visible}
                    label={`${project.id} ${project.product} ${project.channel}`}
                    onClick={() => onToggleVisible(project, !project.is_visible)}
                  />
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                {isSafeUrl(project.folder_url) && (
                  <Button asChild variant="outline" size="sm">
                    <a href={project.folder_url!} target="_blank" rel="noopener noreferrer">
                      <FolderOpen className="h-4 w-4 mr-1.5" />폴더 열기
                    </a>
                  </Button>
                )}
                {canManage && (
                  <>
                    <Button size="sm" onClick={() => onEdit(project)}>
                      <Pencil className="h-4 w-4 mr-1.5" />수정
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => onCopy(project)}>
                      <Copy className="h-4 w-4 mr-1.5" />채널 추가 복사
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setConfirm({ kind: 'project' })}>
                      <Trash2 className="h-4 w-4 mr-1.5" />삭제
                    </Button>
                  </>
                )}
              </div>

              <dl className="rounded-xl border border-border/70 bg-card px-4 py-1">
                <Row label="법인">{project.corp}</Row>
                <Row label="브랜드">{project.brand}</Row>
                <Row label="구성">{project.composition}</Row>
                <Row label="판매가">{project.price == null ? null : formatBroadcastPrice(project.price)}</Row>
                <Row label="방송유형">{project.broadcast_type}</Row>
                {canManage && <Row label="조건">{project.conditions}</Row>}
                <Row label="채널 담당">{project.channel_contact}</Row>
                <Row label="최근 진행">{project.recent}</Row>
                <Row label="다음 할 일">{project.next_action}</Row>
                <Row label="확인 필요">{project.to_check}</Row>
                <Row label="업데이트일">{project.updated_on}</Row>
              </dl>

              <section aria-label="일정" className="space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h3 className="text-sm font-bold">일정 <span className="text-muted-foreground font-medium">{schedules.length}</span></h3>
                  {canManage && (
                    <div className="flex gap-2">
                      {project.channel === PREP_CHANNEL && (
                        <Button size="sm" variant="outline" onClick={() => onFillSchedule(project.id)}>
                          <ListPlus className="h-4 w-4 mr-1" />준비 일정 채우기
                        </Button>
                      )}
                      <Button size="sm" variant="outline" onClick={() => onAddSchedule(project.id)}>
                        <Plus className="h-4 w-4 mr-1" />일정 추가
                      </Button>
                    </div>
                  )}
                </div>
                {schedules.length === 0 ? (
                  <p className="text-sm text-muted-foreground">등록된 일정이 없습니다.</p>
                ) : (
                  <ul className="rounded-xl border border-border/70 bg-card divide-y divide-border/60">
                    {sortSchedules(schedules).map((s) => (
                      <li key={s.id}>
                        <button
                          type="button"
                          onClick={() => onEditSchedule(s)}
                          aria-label={`${s.title} 일정 ${canManage ? '편집' : '보기'}`}
                          className="w-full text-left px-3 py-2 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                        >
                          <span className={s.status === '완료' ? 'text-sm font-medium line-through text-muted-foreground' : 'text-sm font-medium'}>{s.title}</span>
                          <span className="block text-xs text-muted-foreground mt-0.5">
                            {[
                              s.start_date ? `${s.start_date}${s.end_date ? ` ~ ${s.end_date}` : ''}${s.start_time ? ` ${formatScheduleTime(s.start_time)}` : ''}` : '날짜 미정',
                              s.kind, s.status,
                              s.date_status === '확인 필요' ? '날짜 확인 필요' : null,
                              s.assignee_id ? `담당 ${staff.find((x) => x.id === s.assignee_id)?.name ?? '알 수 없음'}` : null,
                            ].filter(Boolean).join(' · ')}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section aria-label="연결 자료" className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold">연결 자료 {docsReady && <span className="text-muted-foreground font-medium">{docs.length}</span>}</h3>
                  {canManage && docsReady && (
                    <Button size="sm" variant="outline" onClick={() => setDocForm({ open: true, doc: null })}>
                      <Plus className="h-4 w-4 mr-1" />자료 추가
                    </Button>
                  )}
                </div>
                {docsError && (
                  <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2">
                    <p className="text-sm text-destructive">연결 자료를 불러오지 못했습니다.</p>
                    <Button size="sm" variant="outline" onClick={() => onRetryDocs?.()}>다시 시도</Button>
                  </div>
                )}
                {docsLoading && <p className="text-sm text-muted-foreground">연결 자료를 불러오는 중입니다.</p>}
                {docsReady && docs.length === 0 && <p className="text-sm text-muted-foreground">연결된 자료가 없습니다.</p>}
                {BROADCAST_DOC_CATEGORIES.map((category) => {
                  const items = docs.filter((d) => d.category === category);
                  if (items.length === 0) return null;
                  return (
                    <div key={category}>
                      <p className="text-xs font-semibold text-muted-foreground mb-1.5">{category} · {items.length}</p>
                      <ul className="rounded-xl border border-border/70 bg-card divide-y divide-border/60">
                        {items.map((d) => (
                          <li key={d.id} className="flex items-start gap-2 px-3 py-2">
                            <div className="min-w-0 flex-1">
                              {isSafeUrl(d.url) ? (
                                <a href={d.url!} target="_blank" rel="noopener noreferrer"
                                  className="text-sm font-medium text-primary hover:underline inline-flex items-start gap-1">
                                  <span className="break-words">{d.title}</span>
                                  <ExternalLink className="h-3.5 w-3.5 mt-0.5 shrink-0" aria-hidden />
                                </a>
                              ) : (
                                <span className="text-sm font-medium break-words">{d.title}</span>
                              )}
                              <p className="text-xs text-muted-foreground mt-0.5">
                                {[d.doc_date, d.note].filter(Boolean).join(' · ') || '-'}
                              </p>
                            </div>
                            {canManage && (
                              <div className="flex shrink-0">
                                <Button size="icon" variant="ghost" className="h-7 w-7" aria-label={`${d.title} 수정`}
                                  onClick={() => setDocForm({ open: true, doc: d })}>
                                  <Pencil className="h-3.5 w-3.5" />
                                </Button>
                                <Button size="icon" variant="ghost" className="h-7 w-7" aria-label={`${d.title} 삭제`}
                                  onClick={() => setConfirm({ kind: 'doc', doc: d })}>
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </section>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {project && (
        <BroadcastDocForm
          open={docForm.open}
          onOpenChange={(open) => setDocForm((s) => ({ ...s, open }))}
          projectId={project.id}
          doc={docForm.doc}
          docIds={allDocIds}
        />
      )}

      <AlertDialog open={!!confirm} onOpenChange={(open) => { if (!open) setConfirm(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirm?.kind === 'project' ? '방송 건 삭제' : '자료 삭제'}</AlertDialogTitle>
            <AlertDialogDescription>
              {confirm?.kind === 'project'
                ? `${project?.id} ${project?.product} (${project?.channel}) 건과 ${docsReady ? `연결 자료 ${docs.length}건` : '연결 자료 전체'}이 함께 삭제됩니다. 되돌릴 수 없습니다.`
                : `"${confirm?.kind === 'doc' ? confirm.doc.title : ''}" 자료를 삭제합니다. 되돌릴 수 없습니다.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>취소</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (confirm) remove.mutate(confirm); setConfirm(null); }}>삭제</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
