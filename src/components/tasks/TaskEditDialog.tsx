import { useEffect, useMemo, useState } from 'react';
import { Repeat, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { isOngoingTask, withOngoingTag } from '@/lib/taskBuckets';
import type { TaskCategory } from './types';

interface Props {
  task: any | null;
  canEdit: boolean;
  tasks: any[];
  profiles: any[];
  categories: TaskCategory[];
  onClose: () => void;
  onSaved: (row: any) => void;
  onShowDetail: (task: any) => void;
  onDelete: (taskId: string, e: React.MouseEvent) => Promise<void>;
  onMakeRepeat: (task: any) => void;
}

const blank = { title: '', description: '', priority: 'medium', assignee_id: '', start_date: '', due_date: '', project_name: '', category_id: '', due_mode: 'date' as 'date' | 'ongoing' };

export default function TaskEditDialog({ task, canEdit, tasks, profiles, categories, onClose, onSaved, onShowDetail, onDelete, onMakeRepeat }: Props) {
  const { toast } = useToast();
  const [form, setForm] = useState(blank);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!task) return;
    setForm({
      title: task.title || '',
      description: task.description || '',
      priority: task.priority || 'medium',
      assignee_id: task.assignee_id || '',
      start_date: task.start_date || '',
      due_date: task.due_date || '',
      project_name: task.project_name || '',
      category_id: task.category_id || '',
      due_mode: isOngoingTask(task) ? 'ongoing' : 'date',
    });
  }, [task]);

  const projectNames = useMemo(() => {
    const names = new Set<string>(tasks.map(t => t.project_name).filter(Boolean));
    if (task?.project_name) names.add(task.project_name);
    return [...names];
  }, [tasks, task]);

  const save = async () => {
    if (!task || !form.title || saving) return;
    setSaving(true);
    const { data, error } = await supabase.from('tasks').update({
      title: form.title,
      description: form.description || null,
      priority: form.priority as any,
      assignee_id: form.assignee_id || null,
      start_date: form.start_date || null,
      due_date: form.due_mode === 'ongoing' ? null : (form.due_date || null),
      tags: withOngoingTag(task.tags, form.due_mode === 'ongoing'),
      project_name: form.project_name || null,
      category_id: form.category_id || null,
    } as any).eq('id', task.id).select('*').maybeSingle();
    setSaving(false);
    if (error || !data) {
      toast({ title: '수정 실패', description: error?.message || '본인 담당 업무 또는 관리자만 수정할 수 있습니다.', variant: 'destructive' });
      return;
    }
    toast({ title: '업무 수정 완료' });
    onSaved(data);
    onClose();
  };

  return (
    <Dialog open={!!task} onOpenChange={open => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{canEdit ? '업무 수정' : '업무 상세'}</DialogTitle>
        </DialogHeader>
        <fieldset disabled={!canEdit} className="mt-2 space-y-4 disabled:opacity-90">
          <div className="space-y-2">
            <Label>프로젝트 (선택)</Label>
            {projectNames.length > 0 && (
              <Select
                value={form.project_name || '__none__'}
                onValueChange={v => setForm(f => ({ ...f, project_name: v === '__none__' ? '' : v }))}
                disabled={!canEdit}
              >
                <SelectTrigger><SelectValue placeholder="기존 프로젝트에서 선택" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">미지정</SelectItem>
                  {projectNames.map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}
                </SelectContent>
              </Select>
            )}
            <Input
              placeholder="또는 새 프로젝트명 직접 입력"
              value={form.project_name}
              onChange={e => setForm(f => ({ ...f, project_name: e.target.value }))}
              readOnly={!canEdit}
            />
          </div>
          <div className="space-y-2"><Label>업무 제목</Label><Input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} readOnly={!canEdit} /></div>
          <div className="space-y-2"><Label>설명</Label><Textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} readOnly={!canEdit} /></div>
          <div className="space-y-2">
            <Label>우선순위</Label>
            <Select value={form.priority} onValueChange={v => setForm(f => ({ ...f, priority: v }))} disabled={!canEdit}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="low">낮음</SelectItem><SelectItem value="medium">보통</SelectItem>
                <SelectItem value="high">높음</SelectItem><SelectItem value="urgent">긴급</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>카테고리</Label>
            <Select value={form.category_id || '__none__'} onValueChange={v => setForm(f => ({ ...f, category_id: v === '__none__' ? '' : v }))} disabled={!canEdit}>
              <SelectTrigger><SelectValue placeholder="카테고리 선택" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">미분류</SelectItem>
                {categories.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>담당자</Label>
            <Select value={form.assignee_id} onValueChange={v => setForm(f => ({ ...f, assignee_id: v }))} disabled={!canEdit}>
              <SelectTrigger><SelectValue placeholder="담당자 선택" /></SelectTrigger>
              <SelectContent>{profiles.map(p => <SelectItem key={p.id} value={p.id}>{p.name_kr}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2"><Label>시작일</Label><Input type="date" value={form.start_date} onChange={e => setForm(f => ({ ...f, start_date: e.target.value }))} readOnly={!canEdit} /></div>
            <div className="space-y-2">
              <Label>마감 기일</Label>
              <Select value={form.due_mode} onValueChange={v => setForm(f => ({ ...f, due_mode: v as 'date' | 'ongoing', due_date: v === 'ongoing' ? '' : f.due_date }))} disabled={!canEdit}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="date">지정일</SelectItem>
                  <SelectItem value="ongoing">상시 (완료 시 종결)</SelectItem>
                </SelectContent>
              </Select>
              {form.due_mode === 'date' ? (
                <Input type="date" value={form.due_date} onChange={e => setForm(f => ({ ...f, due_date: e.target.value }))} readOnly={!canEdit} />
              ) : (
                <p className="text-[11px] text-muted-foreground">기한 없이 진행하고, 완료 단계로 옮길 때 종결됩니다.</p>
              )}
            </div>
          </div>
        </fieldset>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {canEdit && <Button variant="ghost" size="icon" title="업무 삭제" aria-label="업무 삭제" onClick={e => onDelete(task.id, e)}><Trash2 className="h-4 w-4" /></Button>}
          <Button variant="outline" className="flex-1" onClick={() => { const t = task; onClose(); onShowDetail(t); }}>
            댓글·연결·히스토리 보기
          </Button>
          {canEdit && <Button onClick={save} disabled={!form.title || saving} className="flex-1">수정 완료</Button>}
        </div>
        <Button variant="ghost" className="min-h-11 w-full gap-2 text-muted-foreground md:min-h-9" onClick={() => { const t = task; onClose(); onMakeRepeat(t); }}>
          <Repeat className="h-4 w-4" />반복 업무로 만들기
        </Button>
        {!canEdit && (
          <p className="mt-1 text-center text-[11px] text-muted-foreground">본인 담당 업무 또는 관리자만 수정·삭제할 수 있습니다.</p>
        )}
      </DialogContent>
    </Dialog>
  );
}
