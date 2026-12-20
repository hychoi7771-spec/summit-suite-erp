import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Repeat, Plus, Trash2, Pencil, Zap } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import {
  RECURRENCE_LABEL, WEEKDAY_LABELS, buildTaskRow, nextRunDate, skipsOffDays, withSkipOffDays,
  type Recurrence, type TaskTemplate,
} from '@/lib/taskTemplates';
import { REPEAT_WINDOW_DAYS, fetchRecentTasksOfAssignee } from '@/lib/taskQueries';
import { REPEAT_SUGGEST_MIN, buildRepeatSuggestions, templatePrefillFromTask, type TemplatePrefill } from '@/lib/taskRepeat';
import { loadCompanyHolidays } from '@/lib/holidays';

interface Props {
  profiles: any[];
  categories: any[];
  onSuccess?: () => void;
  /** 바깥에서 여닫을 때 사용(없으면 버튼으로만 연다) */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** "반복 업무로 만들기"로 열 때 채워 둘 내용. 저장은 사용자가 한다. */
  prefill?: TemplatePrefill | null;
  onPrefillUsed?: () => void;
}

const emptyForm = {
  name: '',
  title: '',
  description: '',
  priority: 'medium',
  category_id: '',
  assignee_id: '',
  project_name: '',
  recurrence: 'none' as Recurrence,
  weekdays: [] as number[],
  month_day: 1,
  due_offset_days: 0,
  is_active: true,
  skip_offdays: false,
  tags: [] as string[],
};

export default function TaskTemplateDialog({ profiles, categories, onSuccess, open: openProp, onOpenChange, prefill, onPrefillUsed }: Props) {
  const { profile, userRole } = useAuth();
  const isAdmin = userRole === 'ceo' || userRole === 'general_director';
  const { toast } = useToast();
  const [innerOpen, setInnerOpen] = useState(false);
  const open = openProp ?? innerOpen;
  const setOpen = (v: boolean) => { setInnerOpen(v); onOpenChange?.(v); };
  const [templates, setTemplates] = useState<TaskTemplate[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);

  const fetchTemplates = async () => {
    const { data } = await supabase
      .from('task_templates' as any)
      .select('*')
      .order('created_at', { ascending: false });
    setTemplates((data as unknown as TaskTemplate[]) || []);
  };

  useEffect(() => { if (open) fetchTemplates(); }, [open]);

  // 다음 생성 예정일 계산에 쓰는 사내 휴무일
  const [, setHolidaysReady] = useState(0);
  useEffect(() => { if (open) loadCompanyHolidays().then(() => setHolidaysReady(n => n + 1)); }, [open]);

  const fillFrom = (p: TemplatePrefill) => {
    setEditingId(null);
    setForm({ ...emptyForm, ...p, name: p.title });
    setShowForm(true);
  };

  // 업무에서 "반복 업무로 만들기"를 누르면 내용을 채운 채로 연다(자동 저장하지 않는다)
  useEffect(() => {
    if (!open || !prefill) return;
    fillFrom(prefill);
    onPrefillUsed?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, prefill]);

  // 자주 반복한 업무 추천: 기본은 본인, 관리자는 담당자를 바꿔 볼 수 있다
  const [suggestFor, setSuggestFor] = useState('');
  const suggestAssignee = (isAdmin && suggestFor) || profile?.id || '';
  const recent = useQuery({
    queryKey: ['tasks', 'repeat-suggest', suggestAssignee],
    queryFn: () => fetchRecentTasksOfAssignee(suggestAssignee),
    enabled: open && !!suggestAssignee,
    staleTime: 60_000,
  });
  const suggestions = buildRepeatSuggestions(recent.data || [], templates, suggestAssignee);
  const activeProfiles = profiles.filter((p: any) => !p.deleted_at);

  const resetForm = () => { setForm(emptyForm); setEditingId(null); setShowForm(false); };

  const save = async () => {
    if (!form.name.trim() || !form.title.trim()) {
      toast({ title: '템플릿 이름과 업무 제목을 입력하세요', variant: 'destructive' });
      return;
    }
    if (form.recurrence === 'weekly' && form.weekdays.length === 0) {
      toast({ title: '반복할 요일을 선택하세요', variant: 'destructive' });
      return;
    }
    setSaving(true);
    const payload: any = {
      name: form.name.trim(),
      title: form.title.trim(),
      description: form.description || null,
      priority: form.priority,
      category_id: form.category_id || null,
      assignee_id: form.assignee_id || profile?.id || null,
      project_name: form.project_name || null,
      recurrence: form.recurrence,
      weekdays: form.recurrence === 'weekly' ? form.weekdays : [],
      month_day: form.recurrence === 'monthly' ? form.month_day : null,
      due_offset_days: Number(form.due_offset_days) || 0,
      is_active: form.is_active,
      tags: withSkipOffDays(form.tags, form.recurrence === 'daily' && form.skip_offdays),
    };
    let error;
    if (editingId) {
      ({ error } = await supabase.from('task_templates' as any).update(payload).eq('id', editingId));
    } else {
      ({ error } = await supabase.from('task_templates' as any).insert({ ...payload, created_by: profile?.id }));
    }
    setSaving(false);
    if (error) { toast({ title: '저장 실패', description: error.message, variant: 'destructive' }); return; }
    toast({ title: editingId ? '템플릿이 수정되었습니다' : '템플릿이 저장되었습니다' });
    resetForm();
    fetchTemplates();
  };

  const startEdit = (t: TaskTemplate) => {
    setEditingId(t.id);
    setShowForm(true);
    setForm({
      name: t.name,
      title: t.title,
      description: t.description || '',
      priority: t.priority || 'medium',
      category_id: t.category_id || '',
      assignee_id: t.assignee_id || '',
      project_name: t.project_name || '',
      recurrence: t.recurrence,
      weekdays: t.weekdays || [],
      month_day: t.month_day || 1,
      due_offset_days: t.due_offset_days ?? 0,
      is_active: t.is_active,
      skip_offdays: skipsOffDays(t),
      tags: t.tags || [],
    });
  };

  const remove = async (id: string) => {
    const { error } = await supabase.from('task_templates' as any).delete().eq('id', id);
    if (error) { toast({ title: '삭제 실패', description: error.message, variant: 'destructive' }); return; }
    toast({ title: '템플릿이 삭제되었습니다' });
    fetchTemplates();
  };

  const toggleActive = async (t: TaskTemplate) => {
    const { data, error } = await supabase.from('task_templates' as any).update({ is_active: !t.is_active }).eq('id', t.id).select('id');
    if (error || !data?.length) toast({ title: '변경하지 못했습니다', description: error?.message || '만든 사람 또는 관리자만 바꿀 수 있습니다.', variant: 'destructive' });
    fetchTemplates();
  };

  const generateNow = async (t: TaskTemplate) => {
    const { error } = await supabase.from('tasks').insert(buildTaskRow(t, profile?.id) as any);
    if (error) { toast({ title: '업무 생성 실패', description: error.message, variant: 'destructive' }); return; }
    toast({ title: '업무가 생성되었습니다', description: t.title });
    onSuccess?.();
  };

  const recurrenceText = (t: TaskTemplate) => {
    if (t.recurrence === 'weekly') return `매주 ${(t.weekdays || []).map(d => WEEKDAY_LABELS[d]).join('·')}`;
    if (t.recurrence === 'monthly') return `매월 ${t.month_day}일`;
    if (t.recurrence === 'daily') return skipsOffDays(t) ? '매일 (주말·휴무일 제외)' : '매일';
    return '수동';
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) resetForm(); }}>
      <DialogTrigger asChild>
        <Button variant="outline" className="h-11 gap-2 shrink-0 md:h-10">
          <Repeat className="h-4 w-4" />템플릿 · 반복
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[620px]">
        <DialogHeader className="sticky top-0 bg-background z-10 pb-2">
          <DialogTitle>업무 템플릿 · 반복 업무</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <p className="text-xs text-muted-foreground">
            자주 등록하는 업무를 템플릿으로 저장하고, 매일·매주·매월 자동 생성되도록 설정할 수 있습니다.
            반복 업무는 템플릿을 만든 사람이 업무 화면을 연 날에 생성됩니다.
          </p>

          {!showForm && (
            <section className="space-y-2 rounded-lg border p-3" aria-label="자주 반복한 업무">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-medium">자주 반복한 업무</p>
                  <p className="text-xs text-muted-foreground">최근 {REPEAT_WINDOW_DAYS}일 동안 같은 제목으로 {REPEAT_SUGGEST_MIN}건 이상 등록된 업무입니다.</p>
                </div>
                {isAdmin && (
                  <Select value={suggestAssignee} onValueChange={setSuggestFor}>
                    <SelectTrigger className="h-11 w-36 md:h-9" aria-label="추천 담당자"><SelectValue placeholder="담당자" /></SelectTrigger>
                    <SelectContent>
                      {activeProfiles.map((p: any) => <SelectItem key={p.id} value={p.id}>{p.name_kr}</SelectItem>)}
                    </SelectContent>
                  </Select>
                )}
              </div>
              {recent.isLoading && <p className="text-xs text-muted-foreground">불러오는 중</p>}
              {recent.isError && (
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span>추천 목록을 불러오지 못했습니다.</span>
                  <Button size="sm" variant="outline" onClick={() => recent.refetch()}>다시 시도</Button>
                </div>
              )}
              {!recent.isLoading && !recent.isError && suggestions.length === 0 && (
                <p className="text-xs text-muted-foreground">추천할 반복 업무가 없습니다.</p>
              )}
              <ul className="divide-y">
                {suggestions.map(sg => (
                  <li key={sg.key}>
                    <Button
                      type="button"
                      variant="ghost"
                      className="flex h-auto min-h-11 w-full items-center justify-between gap-3 whitespace-normal px-1 py-2 text-left"
                      onClick={() => fillFrom(templatePrefillFromTask(sg.sample))}
                    >
                      <span className="min-w-0 break-words text-sm">{sg.sample.title}</span>
                      <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{sg.count}건</span>
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {!showForm && (
            <Button size="sm" className="gap-1.5" onClick={() => { setForm(emptyForm); setEditingId(null); setShowForm(true); }}>
              <Plus className="h-3.5 w-3.5" />새 템플릿
            </Button>
          )}

          {showForm && (
            <div className="rounded-lg border p-3 space-y-3 bg-muted/30">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>템플릿 이름 *</Label>
                  <Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="예: 주간보고 작성" />
                </div>
                <div className="space-y-1.5">
                  <Label>업무 제목 *</Label>
                  <Input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="예: 주간 업무보고 제출" />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>업무 내용</Label>
                <Textarea rows={3} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>우선순위</Label>
                  <Select value={form.priority} onValueChange={v => setForm(f => ({ ...f, priority: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">낮음</SelectItem>
                      <SelectItem value="medium">보통</SelectItem>
                      <SelectItem value="high">높음</SelectItem>
                      <SelectItem value="urgent">긴급</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>카테고리</Label>
                  <Select value={form.category_id || 'none'} onValueChange={v => setForm(f => ({ ...f, category_id: v === 'none' ? '' : v }))}>
                    <SelectTrigger><SelectValue placeholder="선택 없음" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">선택 없음</SelectItem>
                      {categories.map((c: any) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>담당자</Label>
                  <Select value={form.assignee_id || profile?.id || ''} onValueChange={v => setForm(f => ({ ...f, assignee_id: v }))}>
                    <SelectTrigger><SelectValue placeholder="담당자" /></SelectTrigger>
                    <SelectContent>
                      {profiles.map((p: any) => <SelectItem key={p.id} value={p.id}>{p.name_kr}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>프로젝트명</Label>
                  <Input value={form.project_name} onChange={e => setForm(f => ({ ...f, project_name: e.target.value }))} />
                </div>
              </div>

              <Separator />

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>반복 주기</Label>
                  <Select value={form.recurrence} onValueChange={v => setForm(f => ({ ...f, recurrence: v as Recurrence }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {(Object.keys(RECURRENCE_LABEL) as Recurrence[]).map(k => (
                        <SelectItem key={k} value={k}>{RECURRENCE_LABEL[k]}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>마감 기한 (생성일 +일)</Label>
                  <Input type="number" min={0} value={form.due_offset_days}
                    onChange={e => setForm(f => ({ ...f, due_offset_days: Number(e.target.value) }))} />
                </div>
              </div>

              {form.recurrence === 'weekly' && (
                <div className="space-y-1.5">
                  <Label>반복 요일</Label>
                  <div className="flex gap-1.5 flex-wrap">
                    {WEEKDAY_LABELS.map((label, idx) => {
                      const on = form.weekdays.includes(idx);
                      return (
                        <Button key={idx} type="button" size="sm" variant={on ? 'default' : 'outline'}
                          className="w-9 px-0"
                          onClick={() => setForm(f => ({
                            ...f,
                            weekdays: on ? f.weekdays.filter(d => d !== idx) : [...f.weekdays, idx].sort(),
                          }))}>
                          {label}
                        </Button>
                      );
                    })}
                  </div>
                </div>
              )}

              {form.recurrence === 'monthly' && (
                <div className="space-y-1.5">
                  <Label>매월 며칠</Label>
                  <Input type="number" min={1} max={31} value={form.month_day}
                    onChange={e => setForm(f => ({ ...f, month_day: Number(e.target.value) }))} />
                </div>
              )}

              {form.recurrence === 'daily' && (
                <div className="flex items-center justify-between gap-3 rounded-md border px-3 py-2">
                  <div>
                    <p className="text-sm font-medium">주말·휴무일 건너뛰기</p>
                    <p className="text-xs text-muted-foreground">토·일요일, 공휴일, 회사 휴무일에는 생성하지 않습니다.</p>
                  </div>
                  <Switch aria-label="주말·휴무일 건너뛰기" checked={form.skip_offdays} onCheckedChange={v => setForm(f => ({ ...f, skip_offdays: v }))} />
                </div>
              )}

              <p className="text-xs text-muted-foreground">
                반복 주기를 고르고 저장해야 자동 생성이 시작됩니다. 생성은 템플릿을 만든 사람이 업무 화면을 연 날에 이뤄집니다.
              </p>

              <div className="flex items-center justify-between rounded-md border px-3 py-2">
                <div>
                  <p className="text-sm font-medium">자동 생성 사용</p>
                  <p className="text-xs text-muted-foreground">끄면 수동 생성만 가능합니다.</p>
                </div>
                <Switch checked={form.is_active} onCheckedChange={v => setForm(f => ({ ...f, is_active: v }))} />
              </div>

              <div className="flex justify-end gap-2">
                <Button variant="outline" size="sm" onClick={resetForm}>취소</Button>
                <Button size="sm" onClick={save} disabled={saving}>{editingId ? '수정' : '저장'}</Button>
              </div>
            </div>
          )}

          <div className="space-y-2">
            {templates.length === 0 && (
              <p className="text-sm text-muted-foreground py-6 text-center">저장된 템플릿이 없습니다.</p>
            )}
            {templates.map(t => {
              const next = nextRunDate(t);
              const mine = isAdmin || t.created_by === profile?.id;
              return (
                <div key={t.id} className="flex flex-wrap items-start justify-between gap-3 rounded-lg border p-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="break-words text-sm font-medium">{t.name}</span>
                      <Badge variant="secondary" className="text-[11px]">{recurrenceText(t)}</Badge>
                      {!t.is_active && <Badge variant="outline" className="text-[11px]">중지</Badge>}
                    </div>
                    <p className="mt-1 break-words text-xs text-muted-foreground">{t.title}</p>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      다음 생성 예정: {t.recurrence === 'none' ? '수동 생성' : next || '꺼짐'}
                      {' · '}최근 생성: {t.last_generated_date || '없음'}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Switch
                      aria-label={`${t.name} 자동 생성 ${t.is_active ? '끄기' : '켜기'}`}
                      checked={t.is_active}
                      disabled={!mine}
                      onCheckedChange={() => toggleActive(t)}
                    />
                    <Button size="sm" variant="ghost" className="h-11 gap-1 px-2 md:h-8" onClick={() => generateNow(t)}>
                      <Zap className="h-3.5 w-3.5" />생성
                    </Button>
                    {mine && (
                      <>
                        <Button size="icon" variant="ghost" className="h-11 w-11 md:h-8 md:w-8" aria-label="템플릿 수정" onClick={() => startEdit(t)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button size="icon" variant="ghost" className="h-11 w-11 text-muted-foreground md:h-8 md:w-8" aria-label="템플릿 삭제" onClick={() => remove(t.id)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
