import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { BroadcastProject, sortByChannelProduct } from '@/lib/broadcast';
import {
  BroadcastSchedule, SCHEDULE_DATE_STATUSES, SCHEDULE_KINDS, SCHEDULE_NOTE_HINT, SCHEDULE_STATUSES,
  formatScheduleTime, validateScheduleInput,
} from '@/lib/broadcastSchedule';
import type { BroadcastScheduleApi } from '@/hooks/useBroadcastSchedules';

export type ScheduleEditorState =
  | { schedule: BroadcastSchedule }
  | { defaults: { project_id?: string; start_date?: string } }
  | null;

interface Props {
  state: ScheduleEditorState;
  onClose: () => void;
  projects: BroadcastProject[];
  canManage: boolean;
  api: BroadcastScheduleApi;
}

const NONE = 'none';
const blank = {
  project_id: '', title: '', kind: '기타', start_date: '', end_date: '', start_time: '',
  assignee_id: NONE, status: '예정', date_status: '확정', note: '',
};

export function ScheduleEditDialog({ state, onClose, projects, canManage, api }: Props) {
  const { toast } = useToast();
  const [form, setForm] = useState(blank);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const schedule = state && 'schedule' in state ? state.schedule : null;
  const readOnly = !canManage;

  useEffect(() => {
    if (!state) return;
    setError('');
    setSaving(false);
    if ('schedule' in state) {
      const s = state.schedule;
      setForm({
        project_id: s.project_id, title: s.title, kind: s.kind, start_date: s.start_date ?? '', end_date: s.end_date ?? '',
        start_time: formatScheduleTime(s.start_time), assignee_id: s.assignee_id ?? NONE, status: s.status,
        date_status: s.date_status, note: s.note ?? '',
      });
    } else {
      setForm({ ...blank, project_id: state.defaults.project_id ?? '', start_date: state.defaults.start_date ?? '' });
    }
  }, [state]);

  const set = (key: keyof typeof blank) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

  const submit = async () => {
    const message = validateScheduleInput(form);
    if (message) { setError(message); return; }
    const values = {
      project_id: form.project_id, title: form.title.trim(), kind: form.kind,
      start_date: form.start_date || null, end_date: form.end_date || null, start_time: form.start_time || null,
      assignee_id: form.assignee_id === NONE ? null : form.assignee_id, status: form.status,
      date_status: form.date_status, note: form.note.trim() || null,
    };
    setSaving(true);
    setError('');
    try {
      if (schedule) await api.update(schedule.id, values);
      else await api.create([{ ...values, auto_generated: false, recording_offset_days: null }]);
      toast({ title: schedule ? '일정을 수정했습니다' : '일정을 추가했습니다' });
      onClose();
    } catch (e) {
      setError(`저장하지 못했습니다. ${(e as Error).message}`);
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!schedule) return;
    setConfirmDelete(false);
    try {
      await api.remove(schedule.id);
      toast({ title: '일정을 삭제했습니다' });
      onClose();
    } catch (e) {
      setError(`삭제하지 못했습니다. ${(e as Error).message}`);
    }
  };

  const select = (key: keyof typeof blank, label: string, options: readonly string[]) => (
    <div className="space-y-1.5">
      <Label htmlFor={`bs-${key}`}>{label}</Label>
      <Select value={form[key]} onValueChange={set(key)} disabled={readOnly}>
        <SelectTrigger id={`bs-${key}`}><SelectValue /></SelectTrigger>
        <SelectContent>{options.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
      </Select>
    </div>
  );

  return (
    <>
      <Dialog open={!!state} onOpenChange={(open) => { if (!open) onClose(); }}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{readOnly ? '일정 보기' : schedule ? '일정 수정' : '일정 추가'}</DialogTitle>
            <DialogDescription>
              {schedule?.auto_generated ? '준비 일정 채우기로 만든 일정입니다. 직접 고칠 수 있습니다.' : '날짜를 비워두면 날짜 미정으로 저장됩니다.'}
            </DialogDescription>
          </DialogHeader>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (!readOnly) submit(); }}>
            <div className="space-y-1.5">
              <Label htmlFor="bs-project">방송 건</Label>
              <Select value={form.project_id} onValueChange={set('project_id')} disabled={readOnly}>
                <SelectTrigger id="bs-project"><SelectValue placeholder="방송 건 선택" /></SelectTrigger>
                <SelectContent>
                  {sortByChannelProduct(projects).map((p) => (
                    <SelectItem key={p.id} value={p.id}>{p.channel} · {p.product} · {p.id}{p.broadcast_type ? ` (${p.broadcast_type})` : ''}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bs-title">일정명</Label>
              <Input id="bs-title" value={form.title} disabled={readOnly} onChange={(e) => set('title')(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              {select('kind', '종류', SCHEDULE_KINDS)}
              {select('date_status', '날짜 상태', SCHEDULE_DATE_STATUSES)}
              <div className="space-y-1.5">
                <Label htmlFor="bs-start">시작일</Label>
                <Input id="bs-start" type="date" value={form.start_date} disabled={readOnly} onChange={(e) => set('start_date')(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bs-end">종료일</Label>
                <Input id="bs-end" type="date" value={form.end_date} disabled={readOnly} onChange={(e) => set('end_date')(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bs-time">시간</Label>
                <Input id="bs-time" type="time" value={form.start_time} disabled={readOnly} onChange={(e) => set('start_time')(e.target.value)} />
              </div>
              {select('status', '상태', SCHEDULE_STATUSES)}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bs-assignee">담당자</Label>
              <Select value={form.assignee_id} onValueChange={set('assignee_id')} disabled={readOnly}>
                <SelectTrigger id="bs-assignee"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>담당자 없음</SelectItem>
                  {api.staff.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bs-note">메모</Label>
              <Textarea id="bs-note" rows={3} value={form.note} disabled={readOnly} aria-describedby="bs-note-hint"
                onChange={(e) => set('note')(e.target.value)} />
              <p id="bs-note-hint" className="text-xs text-muted-foreground">{SCHEDULE_NOTE_HINT}</p>
            </div>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <DialogFooter className="gap-2 sm:justify-between">
              {schedule && !readOnly ? (
                <Button type="button" variant="outline" onClick={() => setConfirmDelete(true)}>
                  <Trash2 className="h-4 w-4 mr-1.5" />삭제
                </Button>
              ) : <span />}
              <div className="flex gap-2 justify-end">
                <Button type="button" variant="outline" onClick={onClose}>{readOnly ? '닫기' : '취소'}</Button>
                {!readOnly && <Button type="submit" disabled={saving}>{saving ? '저장 중' : '저장'}</Button>}
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>일정 삭제</AlertDialogTitle>
            <AlertDialogDescription>「{schedule?.title}」 일정을 삭제합니다. 되돌릴 수 없습니다.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>취소</AlertDialogCancel>
            <AlertDialogAction onClick={remove}>삭제</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
