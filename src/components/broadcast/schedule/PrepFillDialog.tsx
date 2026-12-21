import { useEffect, useMemo, useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { BroadcastProject } from '@/lib/broadcast';
import { NS_PREP_TEMPLATE, buildPrepPlan, isDuplicatePrepItem } from '@/lib/broadcastSchedule';
import type { BroadcastScheduleApi } from '@/hooks/useBroadcastSchedules';

export const PREP_CHANNEL = 'NS홈쇼핑';

interface Props {
  /** null = 닫힘, '' = 방송 건 미선택 */
  projectId: string | null;
  onClose: () => void;
  projects: BroadcastProject[];
  api: BroadcastScheduleApi;
}

interface Row { title: string; date: string; include: boolean; touched: boolean }
const offsetLabel = (offset: number | null) => (offset == null ? '날짜 미정' : offset === 0 ? '녹화 D-day' : `녹화 D${offset}`);

export function PrepFillDialog({ projectId, onClose, projects, api }: Props) {
  const { toast } = useToast();
  const nsProjects = useMemo(() => projects.filter((p) => p.channel === PREP_CHANNEL), [projects]);
  const [selected, setSelected] = useState('');
  const [recordingDate, setRecordingDate] = useState('');
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const existing = useMemo(() => api.schedules.filter((s) => s.project_id === selected), [api.schedules, selected]);

  // 열거나 방송 건을 바꾸면 기존 녹화 일정의 날짜를 녹화일로 불러온다
  useEffect(() => {
    if (projectId == null) return;
    setSelected(projectId);
    setError('');
  }, [projectId]);
  useEffect(() => {
    if (projectId == null) return;
    const recording = api.schedules.find((s) => s.project_id === selected && s.kind === '녹화' && s.start_date);
    const date = recording?.start_date ?? '';
    setRecordingDate(date);
    setRows(buildPrepPlan(date || null).map((p) => ({ title: p.title, date: p.start_date ?? '', include: true, touched: false })));
  }, [projectId, selected]); // eslint-disable-line react-hooks/exhaustive-deps

  const changeRecordingDate = (date: string) => {
    setRecordingDate(date);
    const plan = buildPrepPlan(date || null);
    setRows((prev) => prev.map((r, i) => (r.touched ? r : { ...r, date: plan[i].start_date ?? '' })));
  };
  const setRow = (i: number, patch: Partial<Row>) => setRows((prev) => prev.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));

  const duplicate = (i: number) => isDuplicatePrepItem({ title: rows[i].title, kind: NS_PREP_TEMPLATE[i].kind, offset: NS_PREP_TEMPLATE[i].offset }, existing);
  // 이미 녹화 일정이 있으면 그 날짜를 기준으로만 만든다
  const lockedRecording = existing.some((s) => s.kind === '녹화' && s.start_date);
  const targets = rows.map((r, i) => ({ r, i })).filter(({ r, i }) => r.include && !duplicate(i));

  const submit = async () => {
    if (!selected) { setError('방송 건을 선택해 주세요.'); return; }
    if (!recordingDate) { setError('녹화일을 입력해 주세요.'); return; }
    if (targets.some(({ r }) => !r.title.trim())) { setError('일정명을 입력해 주세요.'); return; }
    if (new Set(targets.map(({ r }) => r.title.trim())).size !== targets.length) { setError('같은 이름의 일정이 두 번 들어 있습니다.'); return; }
    if (targets.length === 0) { setError('새로 만들 일정이 없습니다. 이미 모두 등록되어 있습니다.'); return; }
    setSaving(true);
    setError('');
    try {
      await api.create(targets.map(({ r, i }) => ({
        project_id: selected, title: r.title.trim(), kind: NS_PREP_TEMPLATE[i].kind,
        start_date: r.date || null, end_date: null, start_time: null, assignee_id: null, status: '예정',
        date_status: '확정', note: null, auto_generated: true, recording_offset_days: NS_PREP_TEMPLATE[i].offset,
      })));
      toast({ title: `준비 일정 ${targets.length}건을 등록했습니다` });
      onClose();
    } catch (e) {
      setError(`등록하지 못했습니다. ${(e as Error).message}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={projectId != null} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>NS홈쇼핑 준비 일정 채우기</DialogTitle>
          <DialogDescription>녹화일을 넣으면 만들 일정을 먼저 보여줍니다. 이름과 날짜를 고친 뒤 등록하세요.</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); submit(); }}>
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_11rem] gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="pf-project">방송 건</Label>
              <Select value={selected} onValueChange={setSelected}>
                <SelectTrigger id="pf-project"><SelectValue placeholder="NS홈쇼핑 방송 건 선택" /></SelectTrigger>
                <SelectContent>
                  {nsProjects.map((p) => (
                    <SelectItem key={p.id} value={p.id}>{p.channel} · {p.product} · {p.id}{p.broadcast_type ? ` (${p.broadcast_type})` : ''}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pf-recording">녹화일</Label>
              <Input id="pf-recording" type="date" value={recordingDate} disabled={lockedRecording} aria-describedby={lockedRecording ? 'pf-recording-hint' : undefined}
                onChange={(e) => changeRecordingDate(e.target.value)} />
            </div>
          </div>

          {lockedRecording && (
            <p id="pf-recording-hint" className="text-xs text-muted-foreground">
              이미 등록된 녹화 일정의 날짜를 기준으로 합니다. 녹화일을 바꾸려면 녹화 일정을 직접 수정하세요.
            </p>
          )}
          <ul aria-label="만들 일정 목록" className="rounded-xl border border-border/70 divide-y divide-border/60">
            {rows.map((row, i) => {
              const dup = !!selected && duplicate(i);
              const offset = NS_PREP_TEMPLATE[i].offset;
              return (
                <li key={i} className="p-3 space-y-2">
                  <div className="flex items-center gap-2">
                    <Checkbox
                      id={`pf-include-${i}`}
                      aria-label={`${row.title} 만들기`}
                      checked={row.include && !dup}
                      disabled={dup}
                      onCheckedChange={(v) => setRow(i, { include: v === true })}
                    />
                    <span className="text-xs font-semibold text-muted-foreground">{offsetLabel(offset)} · {NS_PREP_TEMPLATE[i].kind}</span>
                    {dup && <span className="text-xs font-semibold text-muted-foreground border border-border rounded-md px-1.5 py-0.5">이미 있음 · 만들지 않음</span>}
                  </div>
                  <div className="grid grid-cols-[1fr_10rem] gap-2">
                    <Input aria-label={`${i + 1}번째 일정명`} value={row.title} disabled={dup || !row.include}
                      onChange={(e) => setRow(i, { title: e.target.value })} />
                    <Input aria-label={`${i + 1}번째 날짜`} type="date" value={row.date} disabled={dup || !row.include}
                      onChange={(e) => setRow(i, { date: e.target.value, touched: true })} />
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="text-xs text-muted-foreground">
            등록한 뒤에도 모두 직접 고칠 수 있습니다. 녹화일을 바꾸면 직접 고치지 않은 예정 일정만 함께 옮길지 묻습니다.
          </p>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>취소</Button>
            <Button type="submit" disabled={saving}>{saving ? '등록 중' : `${targets.length}건 등록`}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
