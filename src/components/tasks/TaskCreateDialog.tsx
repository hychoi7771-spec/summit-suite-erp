import { useEffect, useMemo, useState } from 'react';
import { Calendar, Plus, Repeat } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { notifyAdmins, notifyUser } from '@/lib/notifications';
import { shouldNotifyAdminsOnTaskCreate } from '@/lib/taskNotifyRules';
import { ONGOING_TAG, countSameTitle, localDateISO, type TaskStatus } from '@/lib/taskBuckets';
import {
  PromotionSubForm, emptyPromotionSubForm, upsertPromotionForTask, resolveOrCreateChannel,
  type PromotionSubFormValue,
} from '@/components/promotions/PromotionSubForm';
import type { TaskCategory } from './types';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 불러온 목록(미완료 + 최근 완료) — 프로젝트 후보와 반복 안내에 쓴다 */
  tasks: any[];
  profiles: any[];
  categories: TaskCategory[];
  products: any[];
  onCreated: (row: any) => void;
  /** 기존 템플릿·반복 창 열기 */
  onOpenTemplates: () => void;
}

const REPEAT_HINT_MIN = 3;

type ParsedPromo = { product_id: string; product_name: string; promo_price: number; regular_price: number | null };

/** 설명에서 "상품명 가격" 형태의 줄을 찾아 품목별 행사 항목을 뽑는다 */
function parsePromoLines(desc: string, products: any[]): ParsedPromo[] {
  if (!desc || products.length === 0) return [];
  const sorted = [...products].sort((a, b) => (b.name?.length || 0) - (a.name?.length || 0));
  const items: ParsedPromo[] = [];
  const seen = new Set<string>();
  for (const raw of desc.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const matched = sorted.find(p => p.name && line.toLowerCase().includes(String(p.name).toLowerCase()));
    if (!matched) continue;
    const nums = (line.match(/\d[\d,]*/g) || []).map(n => Number(n.replace(/,/g, ''))).filter(n => n >= 100);
    if (nums.length === 0) continue;
    let promo: number;
    let regular: number | null = null;
    if (nums.length >= 2) {
      const sortedNums = [...nums].sort((a, b) => a - b);
      promo = sortedNums[0];
      regular = sortedNums[sortedNums.length - 1];
      if (regular === promo) regular = null;
    } else {
      promo = nums[0];
    }
    if (seen.has(matched.id)) continue;
    seen.add(matched.id);
    items.push({ product_id: matched.id, product_name: matched.name, promo_price: promo, regular_price: regular });
  }
  return items;
}

export default function TaskCreateDialog({ open, onOpenChange, tasks, profiles, categories, products, onCreated, onOpenTemplates }: Props) {
  const { profile } = useAuth();
  const { toast } = useToast();
  const emptyForm = () => ({
    title: '', description: '', priority: 'medium', assignee_id: profile?.id || '', start_date: '', due_date: '',
    project_name: '', category_id: '', due_mode: 'date' as 'date' | 'ongoing',
  });
  const [form, setForm] = useState(emptyForm);
  const [createMode, setCreateMode] = useState<'now' | 'scheduled'>('now');
  const [submitting, setSubmitting] = useState(false);
  const [promotionSubForm, setPromotionSubForm] = useState<PromotionSubFormValue>(emptyPromotionSubForm);

  // 담당자가 비어 있으면 본인으로 채운다
  useEffect(() => {
    if (profile?.id) setForm(f => (f.assignee_id ? f : { ...f, assignee_id: profile.id }));
  }, [profile?.id, open]);

  const projectNames = useMemo(
    () => [...new Set(tasks.map(t => t.project_name).filter(Boolean))] as string[],
    [tasks],
  );
  const promoCategory = categories.find(c => c.system_slug === 'promotion');
  const isPromoSelected = !!(promoCategory && form.category_id === promoCategory.id);
  const parsedPromo = useMemo(
    () => (isPromoSelected ? parsePromoLines(form.description, products) : []),
    [isPromoSelected, form.description, products],
  );
  const sameTitleCount = useMemo(
    () => countSameTitle(tasks, form.assignee_id || profile?.id, form.title),
    [tasks, form.assignee_id, form.title, profile?.id],
  );

  const handleAdd = async () => {
    if (!form.title || submitting) return;
    if (createMode === 'scheduled' && !form.start_date) {
      toast({ title: '예약 등록 실패', description: '예약 업무는 시작일이 필수입니다.', variant: 'destructive' });
      return;
    }
    setSubmitting(true);
    try {
      const today = localDateISO();
      const finalStatus: TaskStatus =
        createMode === 'scheduled' && form.start_date && form.start_date > today ? 'scheduled' : 'todo';

      // 카테고리: 직접 선택 또는 자동 분류
      let resolvedCategoryId: string | null = form.category_id || null;
      if (!resolvedCategoryId && categories.length > 0) {
        try {
          const { data: ai } = await supabase.functions.invoke('classify-task', {
            body: {
              title: form.title,
              description: form.description || '',
              categories: categories.map(c => ({ id: c.id, name: c.name })),
            },
          });
          if (ai?.category_id) resolvedCategoryId = ai.category_id;
        } catch (e) {
          console.warn('auto-classify failed', e);
        }
      }

      const isPromo = !!(resolvedCategoryId && promoCategory && resolvedCategoryId === promoCategory.id);
      const parsedItems = isPromo ? parsePromoLines(form.description, products) : [];
      const useMulti = isPromo && parsedItems.length > 0;
      const hasPromoInfo = !!(
        promotionSubForm.product_name.trim() ||
        promotionSubForm.channel_name.trim() ||
        promotionSubForm.md_id ||
        promotionSubForm.promo_price
      );

      const { data: inserted, error } = await supabase.from('tasks').insert({
        title: form.title,
        description: form.description || null,
        priority: form.priority as any,
        assignee_id: form.assignee_id || profile?.id || null,
        start_date: form.start_date || null,
        due_date: form.due_mode === 'ongoing' ? null : (form.due_date || null),
        tags: form.due_mode === 'ongoing' ? [ONGOING_TAG] : [],
        project_name: form.project_name || null,
        category_id: resolvedCategoryId,
        status: finalStatus as any,
      } as any).select('*').single();
      if (error) {
        toast({ title: '업무 등록 실패', description: error.message, variant: 'destructive' });
        return;
      }
      let created: any = inserted;

      if (isPromo && inserted?.id && (useMulti || hasPromoInfo)) {
        try {
          if (useMulti) {
            const resolvedChannelId = promotionSubForm.channel_id
              || (promotionSubForm.channel_name.trim()
                ? await resolveOrCreateChannel(promotionSubForm.channel_name, promotionSubForm.md_id)
                : null);
            const rows = parsedItems.map(it => ({
              product_id: it.product_id,
              channel_id: resolvedChannelId,
              md_id: promotionSubForm.md_id || null,
              kind: promotionSubForm.kind || 'other',
              placement: promotionSubForm.placement || null,
              regular_price: it.regular_price,
              promo_price: it.promo_price,
              start_date: form.start_date || null,
              end_date: form.due_date || null,
              task_id: inserted.id,
              created_by: profile?.id,
            }));
            const { data: promos, error: pErr } = await supabase.from('promotions').insert(rows as any).select('id');
            if (pErr) throw pErr;
            if (promos && promos[0]) {
              await supabase.from('tasks').update({ promotion_id: promos[0].id } as any).eq('id', inserted.id);
              created = { ...created, promotion_id: promos[0].id };
            }
            toast({ title: `행사 ${rows.length}건이 자동 등록되었습니다` });
          } else {
            await upsertPromotionForTask({
              taskId: inserted.id,
              form: promotionSubForm,
              startDate: form.start_date,
              endDate: form.due_date,
              createdBy: profile?.id,
            });
            toast({ title: '행사 현황에 자동 등록되었습니다' });
          }
        } catch (e: any) {
          toast({ title: '행사 정보 저장 실패', description: e.message, variant: 'destructive' });
        }
      }

      const assigneeId = created?.assignee_id ?? (form.assignee_id || profile?.id || null);
      if (shouldNotifyAdminsOnTaskCreate({
        creatorId: profile?.id,
        assigneeId,
        priority: form.priority,
        scheduled: finalStatus === 'scheduled',
      })) {
        await notifyAdmins(
          finalStatus === 'scheduled' ? '새 예약 업무 등록' : '새 업무 등록',
          `"${form.title}" 업무가 ${finalStatus === 'scheduled' ? `${form.start_date}에 예약` : '등록'}되었습니다.`,
          'task',
          inserted?.id,
        );
      }
      if (form.assignee_id && form.assignee_id !== profile?.id) {
        await notifyUser(form.assignee_id, '업무 배정', `"${form.title}" 업무가 배정되었습니다.`, 'task', inserted?.id);
      }
      toast({ title: finalStatus === 'scheduled' ? '예약 업무 등록 완료' : '업무 등록 완료' });
      onCreated(created);
      onOpenChange(false);
      setForm(emptyForm());
      setPromotionSubForm(emptyPromotionSubForm);
      setCreateMode('now');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button className="h-11 shrink-0 gap-2 md:h-10"><Plus className="h-4 w-4" />새 업무 등록</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[560px]">
        <DialogHeader className="sticky top-0 z-10 bg-background pb-2"><DialogTitle>새 업무 등록</DialogTitle></DialogHeader>
        <Tabs value={createMode} onValueChange={v => setCreateMode(v as 'now' | 'scheduled')} className="mt-2">
          <TabsList className="sticky top-12 z-10 grid w-full grid-cols-2 bg-background">
            <TabsTrigger value="now" className="gap-1.5"><Plus className="h-3.5 w-3.5" />즉시 등록</TabsTrigger>
            <TabsTrigger value="scheduled" className="gap-1.5"><Calendar className="h-3.5 w-3.5" />예약 등록</TabsTrigger>
          </TabsList>
          <div className="mt-4 space-y-4">
            {createMode === 'scheduled' && (
              <div className="rounded-md border bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
                예약 업무는 <strong className="text-foreground">시작일</strong>이 되면 자동으로 '할 일'로 이동합니다.
              </div>
            )}
            {isPromoSelected && (
              <div className="space-y-1 rounded-md border bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
                <div><strong className="text-foreground">행사</strong> 카테고리 선택 시 아래 행사 정보가 함께 저장되어 행사 현황에 반영됩니다.</div>
                <div>설명에 <code className="rounded bg-background px-1">상품명 12000</code> 또는 <code className="rounded bg-background px-1">상품명 15000 12000</code>처럼 여러 줄을 입력하면 품목별로 등록됩니다.</div>
                {parsedPromo.length > 0 && (
                  <div className="mt-1.5 border-t pt-1.5">
                    <div className="mb-1 font-medium text-foreground">자동 인식된 품목 {parsedPromo.length}건</div>
                    <ul className="space-y-0.5">
                      {parsedPromo.map(it => (
                        <li key={it.product_id} className="flex items-center gap-1.5">
                          <span className="font-medium text-foreground">{it.product_name}</span>
                          <span>
                            {it.regular_price ? `₩${it.regular_price.toLocaleString()} → ` : ''}₩{it.promo_price.toLocaleString()}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
            <div className="space-y-2">
              <Label>프로젝트 (선택)</Label>
              {projectNames.length > 0 && (
                <Select
                  value={form.project_name || '__none__'}
                  onValueChange={v => setForm(f => ({ ...f, project_name: v === '__none__' ? '' : v }))}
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
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-task-title">업무 제목</Label>
              <Input id="new-task-title" placeholder="업무 제목" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} />
            </div>
            {sameTitleCount >= REPEAT_HINT_MIN && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-muted/50 px-3 py-2">
                <p className="text-xs text-muted-foreground">
                  같은 담당자의 같은 제목 업무가 최근 목록에 <span className="font-semibold text-foreground">{sameTitleCount}건</span> 있습니다. 반복 업무로 등록하시겠어요?
                </p>
                <Button type="button" variant="outline" size="sm" className="h-11 gap-1.5 md:h-9" onClick={onOpenTemplates}>
                  <Repeat className="h-3.5 w-3.5" />템플릿 · 반복 열기
                </Button>
              </div>
            )}
            <div className="space-y-2"><Label>설명</Label><Textarea placeholder="업무 설명" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} /></div>
            <div className="space-y-2">
              <Label>우선순위</Label>
              <Select value={form.priority} onValueChange={v => setForm(f => ({ ...f, priority: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">낮음</SelectItem><SelectItem value="medium">보통</SelectItem>
                  <SelectItem value="high">높음</SelectItem><SelectItem value="urgent">긴급</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>카테고리 (선택)</Label>
              <Select value={form.category_id || '__none__'} onValueChange={v => setForm(f => ({ ...f, category_id: v === '__none__' ? '' : v }))}>
                <SelectTrigger><SelectValue placeholder="카테고리 선택 (행사 선택 시 행사 정보 입력 가능)" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">미분류</SelectItem>
                  {categories.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>담당자</Label>
              <Select value={form.assignee_id} onValueChange={v => setForm(f => ({ ...f, assignee_id: v }))}>
                <SelectTrigger><SelectValue placeholder="담당자 선택" /></SelectTrigger>
                <SelectContent>{profiles.map(p => <SelectItem key={p.id} value={p.id}>{p.name_kr}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>시작일{createMode === 'scheduled' && <span className="ml-0.5 text-muted-foreground">*</span>}</Label>
                <Input
                  type="date"
                  value={form.start_date}
                  onChange={e => setForm(f => ({ ...f, start_date: e.target.value }))}
                  min={createMode === 'scheduled' ? new Date(Date.now() + 86400000).toISOString().slice(0, 10) : undefined}
                />
              </div>
              <div className="space-y-2">
                <Label>마감 기일</Label>
                <Select value={form.due_mode} onValueChange={v => setForm(f => ({ ...f, due_mode: v as 'date' | 'ongoing', due_date: v === 'ongoing' ? '' : f.due_date }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="date">지정일</SelectItem>
                    <SelectItem value="ongoing">상시 (완료 시 종결)</SelectItem>
                  </SelectContent>
                </Select>
                {form.due_mode === 'date' ? (
                  <Input type="date" value={form.due_date} onChange={e => setForm(f => ({ ...f, due_date: e.target.value }))} />
                ) : (
                  <p className="text-[11px] text-muted-foreground">기한 없이 진행하고, 완료 단계로 옮길 때 종결됩니다.</p>
                )}
              </div>
            </div>
            {isPromoSelected && (
              <PromotionSubForm value={promotionSubForm} onChange={setPromotionSubForm} profiles={profiles} defaultMdId={profile?.id} />
            )}
            <Button
              onClick={handleAdd}
              disabled={submitting || !form.title || (createMode === 'scheduled' && !form.start_date)}
              className="w-full"
            >
              {submitting ? '등록 중' : (createMode === 'scheduled' ? '예약 등록' : '등록')}
            </Button>
          </div>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
