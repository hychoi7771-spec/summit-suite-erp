import { Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface Props {
  /** 화면 낭독기용 대상 이름 (예: B13 우리쌀 가래떡 세트 NS홈쇼핑) */
  label: string;
  onClick: () => void;
  className?: string;
}

/** 관리자용 「채널 추가 복사」 버튼. 항상 글자와 함께 보인다 */
export function CopyChannelButton({ label, onClick, className }: Props) {
  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      aria-label={`${label} 채널 추가 복사`}
      onClick={(e) => { e.stopPropagation(); onClick(); }}
      className={cn('h-7 shrink-0 gap-1 px-2 text-xs font-bold whitespace-nowrap border-foreground/30 text-foreground', className)}
    >
      <Copy className="h-3.5 w-3.5" aria-hidden />
      채널 추가 복사
    </Button>
  );
}
