import { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import {
  BROADCAST_STAGES, BroadcastDoc, BroadcastProject, CHANNEL_COPY_NOTICE, broadcastIdPrefix, channelCopyDraft,
  defaultCopyDocIds, isSafeUrl, nextBroadcastId, sameProductChannelProjects,
} from '@/lib/broadcast';
import { StageBadge } from './StageBadge';
import { format } from 'date-fns';

export interface BroadcastCopyResult { id: string; product: string; channel: string; docCount: number }

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project: BroadcastProject | null;
  projects: BroadcastProject[];
  onSaved: (id: string) => void;
  /** 채널 추가 복사: 이 건의 상품 정보를 채운 새 건 등록 창으로 연다. 원본은 바꾸지 않는다 */
  copyFrom?: BroadcastProject | null;
  /** 원본에 연결된 자료 (복사 대상 후보) */
  copyDocs?: BroadcastDoc[];
  /** 연결 자료 목록을 온전히 불러왔는지 */
  copyDocsReady?: boolean;
  onCopied?: (result: BroadcastCopyResult) => void;
}

const empty = {
  id: '', corp: '', brand: '', product: '', composition: '', price: '', channel: '', broadcast_type: '',
  stage: '1 기획', conditions: '', channel_contact: '', recent: '', next_action: '', to_check: '', updated_on: '', folder_url: '',
};
type FormState = typeof empty;

const unique = (values: (string | null)[]) => Array.from(new Set(values.filter(Boolean))) as string[];
const nullable = (v: string) => (v.trim() === '' ? null : v.trim());

export function BroadcastProjectForm({ open, onOpenChange, project, projects, onSaved, copyFrom, copyDocs = [], copyDocsReady = true, onCopied }: Props) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<FormState>(empty);
  const [error, setError] = useState('');
  const [visible, setVisible] = useState(true);
  const copying = !project && !!copyFrom;
  const channelRef = useRef<HTMLInputElement>(null);
  /** 연속 클릭으로 같은 저장이 두 번 나가지 않게 한다 */
  const busy = useRef(false);
  const [idTouched, setIdTouched] = useState(false);
  const [withDocs, setWithDocs] = useState(false);
  const [docIds, setDocIds] = useState<Set<string>>(new Set());
  const [duplicates, setDuplicates] = useState<BroadcastProject[] | null>(null);

  // 창이 열릴 때만 채운다. 열려 있는 동안 목록이 새로 고쳐져도 입력 중인 값은 지키기 위함
  useEffect(() => {
    if (!open) return;
    setError('');
    setIdTouched(false);
    setWithDocs(false);
    setDuplicates(null);
    busy.current = false;
    const today = format(new Date(), 'yyyy-MM-dd');
    if (project) {
      setVisible(project.is_visible);
      setForm({
        id: project.id, corp: project.corp, brand: project.brand ?? '', product: project.product,
        composition: project.composition ?? '', price: project.price == null ? '' : String(project.price),
        channel: project.channel, broadcast_type: project.broadcast_type ?? '', stage: project.stage,
        conditions: project.conditions ?? '', channel_contact: project.channel_contact ?? '', recent: project.recent ?? '',
        next_action: project.next_action ?? '', to_check: project.to_check ?? '', updated_on: project.updated_on ?? '',
        folder_url: project.folder_url ?? '',
      });
    } else if (copyFrom) {
      setVisible(copyFrom.is_visible);
      setForm(channelCopyDraft(copyFrom, projects.map((p) => p.id), today));
      setDocIds(new Set(defaultCopyDocIds(copyDocs)));
    } else {
      setVisible(true);
      setForm({ ...empty, id: nextBroadcastId(projects.map((p) => p.id), 'B'), updated_on: today });
    }
  }, [open, project, copyFrom]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (key: keyof FormState) => (e: { target: { value: string } }) => {
    const value = e.target.value;
    if (key === 'id') setIdTouched(true);
    setForm((f) => {
      const next = { ...f, [key]: value };
      // 복사 중 법인을 바꾸면, 직접 고친 적 없는 ID는 그 법인 규칙의 다음 번호로 맞춘다
      if (copying && key === 'corp' && !idTouched) next.id = nextBroadcastId(projects.map((p) => p.id), broadcastIdPrefix(value));
      return next;
    });
  };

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
        return { id: project.id, docCount: 0 };
      }
      if (copyFrom) {
        // 방송 건과 고른 자료를 한 번에 저장한다. 하나라도 실패하면 아무것도 남지 않는다
        const wanted = withDocs ? copyDocs.filter((d) => docIds.has(d.id)).map((d) => d.id) : [];
        const { data, error } = await supabase.rpc('copy_broadcast_project', {
          _source_id: copyFrom.id, _project: { id, ...payload }, _doc_ids: wanted,
        });
        if (error) {
          throw new Error(
            error.code === '23505' ? `이미 사용 중인 ID입니다: ${id}`
              : error.code === '42501' ? '방송 건 추가는 관리자만 할 수 있습니다.' : error.message,
          );
        }
        const copied = (data as { doc_ids?: string[] } | null)?.doc_ids ?? [];
        return { id, docCount: copied.length };
      }
      const { error } = await supabase.from('broadcast_projects').insert({ id, ...payload });
      if (error) throw new Error(error.code === '23505' ? `이미 사용 중인 ID입니다: ${id}` : error.message);
      return { id, docCount: 0 };
    },
    onSuccess: async ({ id, docCount }) => {
      if (copying) {
        // 새 건이 표·목록에 들어온 뒤 상세 패널을 연다
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ['broadcast-projects'] }),
          queryClient.invalidateQueries({ queryKey: ['broadcast-docs'] }),
        ]);
        onCopied?.({ id, product: form.product.trim(), channel: form.channel.trim(), docCount });
      } else {
        queryClient.invalidateQueries({ queryKey: ['broadcast-projects'] });
        toast({ title: project ? '방송 건을 수정했습니다' : '방송 건을 등록했습니다' });
      }
      onOpenChange(false);
      onSaved(id);
    },
    onError: (e: Error) => setError(e.message),
    onSettled: () => { busy.current = false; },
  });

  const run = () => {
    if (busy.current) return;
    busy.current = true;
    setError('');
    save.mutate();
  };

  const submit = () => {
    if (busy.current || save.isPending) return;
    if (copying) {
      const found = sameProductChannelProjects(projects, form.product, form.channel);
      if (found.length > 0) { setDuplicates(found); return; }
    }
    run();
  };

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

  const pickedCount = copyDocs.filter((d) => docIds.has(d.id)).length;

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          className="max-w-2xl max-h-[90vh] overflow-y-auto"
          onOpenAutoFocus={(e) => { if (copying) { e.preventDefault(); channelRef.current?.focus(); } }}
        >
          <DialogHeader>
            <DialogTitle>
              {project ? `방송 건 수정 · ${project.id}` : copying ? `채널 추가 복사 · 원본 ${copyFrom!.id}` : '방송 건 등록'}
            </DialogTitle>
            <DialogDescription>
              {copying
                ? `${copyFrom!.product} (${copyFrom!.channel}) 건을 복사합니다. 채널만 채우면 저장할 수 있습니다. ${CHANNEL_COPY_NOTICE}.`
                : '법인, 상품, 채널은 필수입니다.'}
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(e) => { e.preventDefault(); submit(); }}
          >
            {copying && (
              <div className="space-y-1.5 rounded-xl border border-primary/40 bg-primary/5 px-4 py-3">
                <Label htmlFor="bp-channel">추가할 채널</Label>
                <Input
                  id="bp-channel" ref={channelRef} value={form.channel} onChange={set('channel')}
                  list="bp-channels" autoComplete="off" placeholder="기존 채널을 고르거나 새 이름 입력"
                />
                <p className="text-xs text-muted-foreground">원본 채널: {copyFrom!.channel}</p>
              </div>
            )}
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
              {!copying && field('channel', '채널', { list: 'bp-channels' })}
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
                  {copying && ` 원본은 ${copyFrom!.is_visible ? '전체 공개' : '숨김'}입니다.`}
                </p>
              </div>
              <Switch id="bp-visible" checked={visible} onCheckedChange={setVisible} />
            </div>
            {copying && (
              <fieldset className="rounded-xl border border-border/70 px-4 py-3 space-y-3">
                <legend className="sr-only">연결 자료 복사</legend>
                <div className="flex items-start gap-2.5">
                  <Checkbox
                    id="bp-copy-docs" className="mt-0.5" checked={withDocs}
                    disabled={!copyDocsReady || copyDocs.length === 0}
                    onCheckedChange={(on) => setWithDocs(on === true)}
                  />
                  <div className="min-w-0">
                    <Label htmlFor="bp-copy-docs">연결 자료도 복사</Label>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {!copyDocsReady ? '연결 자료를 불러오지 못해 복사할 수 없습니다.'
                        : copyDocs.length === 0 ? '원본에 연결된 자료가 없습니다.'
                          : `원본 자료 ${copyDocs.length}건 중 고른 자료의 링크 정보만 새 건에 등록합니다. 일정은 복사하지 않습니다.`}
                    </p>
                  </div>
                </div>
                {withDocs && (
                  <>
                    <ul aria-label="복사할 자료" className="max-h-56 overflow-y-auto rounded-lg border border-border/70 divide-y divide-border/60">
                      {copyDocs.map((d) => (
                        <li key={d.id} className="flex items-start gap-2.5 px-3 py-2">
                          <Checkbox
                            id={`bp-doc-${d.id}`} className="mt-0.5" checked={docIds.has(d.id)}
                            onCheckedChange={(on) => setDocIds((prev) => {
                              const next = new Set(prev);
                              if (on === true) next.add(d.id); else next.delete(d.id);
                              return next;
                            })}
                          />
                          <label htmlFor={`bp-doc-${d.id}`} className="min-w-0 flex-1 text-sm cursor-pointer">
                            <span className="mr-1.5 rounded border border-border bg-muted px-1 text-[11px] font-semibold text-muted-foreground">{d.category}</span>
                            <span className="break-words">{d.title}</span>
                            {d.category === '원가' && <span className="block text-xs text-muted-foreground mt-0.5">원가 자료는 기본 선택에서 빠져 있습니다.</span>}
                          </label>
                        </li>
                      ))}
                    </ul>
                    <p className="text-xs text-muted-foreground">{pickedCount}건 선택</p>
                  </>
                )}
              </fieldset>
            )}
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>취소</Button>
              <Button type="submit" disabled={save.isPending}>{save.isPending ? '저장 중' : '저장'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!duplicates} onOpenChange={(o) => { if (!o) setDuplicates(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>같은 상품·채널 건이 이미 있습니다</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2 text-sm text-muted-foreground">
                <p>{form.product.trim()} · {form.channel.trim()} 건이 {duplicates?.length}건 등록되어 있습니다. 방송유형이 다른 건이라면 그대로 추가해도 됩니다.</p>
                <ul className="max-h-48 overflow-y-auto rounded-lg border border-border/70 divide-y divide-border/60 text-foreground">
                  {duplicates?.map((p) => (
                    <li key={p.id} className="flex flex-wrap items-center gap-x-2 gap-y-1 px-3 py-1.5">
                      <span className="font-mono text-xs text-muted-foreground">{p.id}</span>
                      <span>{p.channel}{p.broadcast_type ? ` · ${p.broadcast_type}` : ' · 방송유형 없음'}</span>
                      <StageBadge stage={p.stage} />
                      {!p.is_visible && <span className="text-xs text-muted-foreground">숨김</span>}
                    </li>
                  ))}
                </ul>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>취소</AlertDialogCancel>
            <AlertDialogAction onClick={() => { setDuplicates(null); run(); }}>그래도 추가</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
