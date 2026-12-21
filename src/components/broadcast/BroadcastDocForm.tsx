import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { BROADCAST_DOC_CATEGORIES, BroadcastDoc, isSafeUrl, nextBroadcastId } from '@/lib/broadcast';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  doc: BroadcastDoc | null;
  docIds: string[];
}

export function BroadcastDocForm({ open, onOpenChange, projectId, doc, docIds }: Props) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ category: '자료', title: '', note: '', doc_date: '', url: '' });
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setForm(doc
      ? { category: doc.category, title: doc.title, note: doc.note ?? '', doc_date: doc.doc_date ?? '', url: doc.url ?? '' }
      : { category: '자료', title: '', note: '', doc_date: '', url: '' });
  }, [open, doc]);

  const save = useMutation({
    mutationFn: async () => {
      if (!form.title.trim()) throw new Error('제목을 입력해 주세요.');
      if (form.url.trim() && !isSafeUrl(form.url.trim())) throw new Error('링크는 http 또는 https 주소로 입력해 주세요.');
      const payload = {
        category: form.category, title: form.title.trim(), note: form.note.trim() || null,
        doc_date: form.doc_date || null, url: form.url.trim() || null,
      };
      const { error } = doc
        ? await supabase.from('broadcast_docs').update(payload).eq('id', doc.id)
        : await supabase.from('broadcast_docs').insert({ id: nextBroadcastId(docIds, 'D'), project_id: projectId, ...payload });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['broadcast-docs'] });
      toast({ title: doc ? '자료를 수정했습니다' : '자료를 추가했습니다' });
      onOpenChange(false);
    },
    onError: (e: Error) => setError(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{doc ? '자료 수정' : '자료 추가'}</DialogTitle>
          <DialogDescription>{projectId}에 연결되는 자료입니다. 원가 자료는 관리자에게만 보입니다.</DialogDescription>
        </DialogHeader>
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); setError(''); save.mutate(); }}>
          <div className="space-y-1.5">
            <Label htmlFor="bd-category">구분</Label>
            <Select value={form.category} onValueChange={(v) => setForm((f) => ({ ...f, category: v }))}>
              <SelectTrigger id="bd-category"><SelectValue /></SelectTrigger>
              <SelectContent>
                {BROADCAST_DOC_CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="bd-title">제목</Label>
            <Input id="bd-title" value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="bd-note">비고</Label>
            <Input id="bd-note" value={form.note} onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="bd-date">날짜</Label>
            <Input id="bd-date" type="date" value={form.doc_date} onChange={(e) => setForm((f) => ({ ...f, doc_date: e.target.value }))} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="bd-url">링크</Label>
            <Input id="bd-url" value={form.url} placeholder="https://" onChange={(e) => setForm((f) => ({ ...f, url: e.target.value }))} />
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
