import { cn } from '@/lib/utils';

/** 관리자 화면에서 숨긴 방송 건임을 글자로 알린다 */
export function HiddenTag({ className }: { className?: string }) {
  return (
    <span className={cn('inline-block shrink-0 rounded border border-border bg-muted px-1 text-[11px] font-semibold text-muted-foreground', className)}>
      숨김
    </span>
  );
}
