import { format, parseISO } from 'date-fns';
import { Undo2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import type { BroadcastScheduleApi } from '@/hooks/useBroadcastSchedules';

const fmt = (d: string | null) => (d ? format(parseISO(d), 'M/d') : '날짜 미정');

/** 날짜 이동 직후의 되돌리기 안내와, 녹화일 변경 시 자동 일정 이동 확인 */
export function ScheduleOverlays({ api }: { api: BroadcastScheduleApi }) {
  return (
    <>
      {api.undo && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-24 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-xl flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 shadow-lg"
        >
          <p className="text-sm flex-1 min-w-0">{api.undo.message}</p>
          <Button size="sm" variant="outline" onClick={api.undoMove}><Undo2 className="h-4 w-4 mr-1.5" />되돌리기</Button>
          <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0" aria-label="되돌리기 안내 닫기" onClick={api.dismissUndo}>
            <X className="h-4 w-4" />
          </Button>
        </div>
      )}

      <AlertDialog open={!!api.shiftPrompt} onOpenChange={(open) => { if (!open) api.dismissShift(); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>나머지 자동 일정도 옮길까요?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2 text-sm text-muted-foreground">
                <p>녹화일이 바뀌었습니다. 아래 자동 일정을 새 녹화일 기준으로 옮깁니다. 직접 날짜를 고친 일정과 완료된 일정은 옮기지 않습니다.</p>
                <ul className="rounded-lg border border-border/70 divide-y divide-border/60 text-foreground">
                  {api.shiftPrompt?.candidates.map((c) => (
                    <li key={c.schedule.id} className="flex justify-between gap-3 px-3 py-1.5">
                      <span className="font-medium">{c.schedule.title}</span>
                      <span className="tabular-nums">{fmt(c.schedule.start_date)} → {fmt(c.start_date)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>그대로 두기</AlertDialogCancel>
            <AlertDialogAction onClick={api.confirmShift}>함께 옮기기</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
