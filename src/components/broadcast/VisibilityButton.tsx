import { Eye, EyeOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface Props {
  /** 지금 공개 상태인지. 공개면 「숨기기」, 숨김이면 「다시 보이기」를 보여준다 */
  visible: boolean;
  /** 화면 낭독기용 대상 이름 (예: B13 우리쌀 가래떡 세트 NS홈쇼핑) */
  label: string;
  onClick: () => void;
  className?: string;
}

/** 관리자용 공개/숨김 전환 버튼. 항상 글자와 함께 보인다 */
export function VisibilityButton({ visible, label, onClick, className }: Props) {
  const text = visible ? '숨기기' : '다시 보이기';
  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      aria-label={`${label} ${text}`}
      onClick={(e) => { e.stopPropagation(); onClick(); }}
      className={cn(
        'h-7 shrink-0 gap-1 px-2 text-xs font-bold whitespace-nowrap',
        visible ? 'border-foreground/30 text-foreground' : 'border-primary/50 text-primary',
        className,
      )}
    >
      {visible ? <EyeOff className="h-3.5 w-3.5" aria-hidden /> : <Eye className="h-3.5 w-3.5" aria-hidden />}
      {text}
    </Button>
  );
}
