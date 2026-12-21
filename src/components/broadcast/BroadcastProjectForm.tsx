import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { BROADCAST_STAGES, BroadcastProject, isSafeUrl, nextBroadcastId } from '@/lib/broadcast';
import { format } from 'date-fns';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project: BroadcastProject | null;
  projects: BroadcastProject[];
  onSaved: (id: string) => void;
}

const empty = {
  id: '', corp: '', brand: '', product: '', composition: '', price: '', channel: '', broadcast_type: '',
  stage: '1 기획', conditions: '', channel_contact: '', recent: '', next_action: '', to_check: '', updated_on: '', folder_url: '',
};
type FormState = typeof empty;

const unique = (values: (string | null)[]) => Array.from(new Set(values.filter(Boolean))) as string[];
const nullable = (v: string) => (v.trim() === '' ? null : v.trim());

export function BroadcastProjectForm({ open, onOpenChange, project, projects, onSaved }: Props) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<FormState>(empty);
  const [error, setError] = useState('');
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (!open) return;
    setError('');
    setVisible(project ? project.is_visible : true);
    if (project) {
      setForm({
        id: project.id, corp: project.corp, brand: project.brand ?? '', product: project.product,
        composition: project.composition ?? '', price: project.price == null ? '' : String(project.price),
        channel: project.channel, broadcast_type: project.broadcast_type ?? '', stage: project.stage,
        conditions: project.conditions ?? '', channel_contact: project.channel_contact ?? '', recent: project.recent ?? '',
        next_action: project.next_action ?? '', to_check: project.to_check ?? '', updated_on: project.updated_on ?? '',
        folder_url: project.folder_url ?? '',
      });
    } else {
      setForm({ ...empty, id: nextBroadcastId(projects.map((p) => p.id), 'B'), updated_on: format(new Date(), 'yyyy-MM-dd') });
    }
  }, [open, project, projects]);

  const set = (key: keyof FormState) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const save = useMutation({
    mutationFn: async () => {
      const id = form.id.trim().toUpperCase();
      if (!/^[A-Z]\d{2,}$/.test(id)) throw new Error('ID는 B01처럼 영문 대문자 1자와 숫자 2자리 이상으로 입력해 주세요.');
      if (!form.corp.trim() || !form.product.trim() || !form.channel.trim()) throw new Error('법인, 상품, 채널은 필수입니다.');
      const priceText = form.price.replace(/,/g, '').trim();
      if (priceText !== '' && !/^\d+$/.test(priceText)) throw new Error('판매가는 숫자만 입력해 주세요.');
      if (form.folder_url.trim() && !isSafeUrl(form.folder_url.trim())) throw new Error('폴더 링크는 http 또는 https 주소로 입력해 주세요.');
      const payload = {
        corp: form.corp.trim(), brand: nullable(form.brand), product: form.product.trim(), composition: nullable(form.composition),
        price: priceText === '' ? null : Number(priceText), channel: form.channel.trim(), broadcast_type: nullable(form.broadcast_type),
        stage: form.stage, conditions: nullable(form.conditions), channel_contact: nullable(form.channel_contact),
        recent: nullable(form.recent), next_action: nullable(form.next_action), to_check: nullable(form.to_check),
        updated_on: nullable(form.updated_on), folder_url: nullable(form.folder_url), is_visible: visible,
      };
      if (project) {
        const { error } = await supabase.from('broadcast_projects').update(payload).eq('id', project.id);
        if (error) throw new Error(error.message);
        return project.id;
      }
      const { error } = await supabase.from('broadcast_projects').insert({ id, ...payload });
      if (error) throw new Error(error.code === '23505' ? `이미 사용 중인 ID입니다: ${id}` : error.message);
      return id;
    },
    onSuccess: (id) => {
      queryClient.invalidateQueries({ queryKey: ['broadcast-projects'] });
      toast({ title: project ? '방송 건을 수정했습니다' : '방송 건을 등록했습니다' });
      onOpenChange(false);
      onSaved(id);
    },
    onError: (e: Error) => setError(e.message),
  });

  const field = (key: keyof FormState, label: string, props: Record<string, unknown> = {}) => (
    <div className="space-y-1.5">
      <Label htmlFor={`bp-${key}`}>{label}</Label>
      <Input id={`bp-${key}`} value={form[key]} onChange={set(key)} {...props} />
    </div>
  );
  const area = (key: keyof FormState, label: string, rows = 2) => (
    <div className="space-y-1.5">
      <Label htmlFor={`bp-${key}`}>{label}</Label>
      <Textarea id={`bp-${key}`} value={form[key]} onChange={set(key)} rows={rows} />
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{project ? `방송 건 수정 · ${project.id}` : '방송 건 등록'}</DialogTitle>
          <DialogDescription>법인, 상품, 채널은 필수입니다.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => { e.preventDefault(); setError(''); save.mutate(); }}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {field('id', 'ID', { disabled: !!project, placeholder: 'B16' })}
            <div className="space-y-1.5">
              <Label htmlFor="bp-stage">단계</Label>
              <Select value={form.stage} onValueChange={(v) => setForm((f) => ({ ...f, stage: v }))}>
                <SelectTrigger id="bp-stage"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {BROADCAST_STAGES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {field('corp', '법인', { list: 'bp-corps' })}
            {field('brand', '브랜드', { list: 'bp-brands' })}
            {field('product', '상품', { list: 'bp-products' })}
            {field('channel', '채널', { list: 'bp-channels' })}
            {field('broadcast_type', '방송유형', { list: 'bp-types' })}
            {field('price', '판매가(원)', { inputMode: 'numeric', placeholder: '비워둘 수 있음' })}
            {field('channel_contact', '채널 담당')}
            {field('updated_on', '업데이트일', { type: 'date' })}
          </div>
          <datalist id="bp-corps">{unique(projects.map((p) => p.corp)).map((v) => <option key={v} value={v} />)}</datalist>
          <datalist id="bp-brands">{unique(projects.map((p) => p.brand)).map((v) => <option key={v} value={v} />)}</datalist>
          <datalist id="bp-products">{unique(projects.map((p) => p.product)).map((v) => <option key={v} value={v} />)}</datalist>
          <datalist id="bp-channels">{unique(projects.map((p) => p.channel)).map((v) => <option key={v} value={v} />)}</datalist>
          <datalist id="bp-types">{unique(projects.map((p) => p.broadcast_type)).map((v) => <option key={v} value={v} />)}</datalist>
          {area('composition', '구성')}
          {area('conditions', '조건 (수수료·매입가·정액 · 관리자만 열람)')}
          {area('recent', '최근 진행', 3)}
          {area('next_action', '다음 할 일')}
          {area('to_check', '확인 필요')}
          {field('folder_url', '폴더 링크', { placeholder: 'https://' })}
          <div className="flex items-center justify-between gap-3 rounded-xl border border-border/70 px-4 py-3">
            <div>
              <Label htmlFor="bp-visible">전체 공개</Label>
              <p className="text-xs text-muted-foreground mt-0.5">
                {visible ? '모든 직원에게 보입니다.' : '숨김 상태입니다. 연결된 일정·자료와 함께 관리자에게만 보입니다.'}
              </p>
            </div>
            <Switch id="bp-visible" checked={visible} onCheckedChange={setVisible} />
          </div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>취소</Button>
            <Button type="submit" disabled={save.isPending}>{save.isPending ? '저장 중' : '저장'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
