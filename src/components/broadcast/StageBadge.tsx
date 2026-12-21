import { cn } from '@/lib/utils';
import { stageBadgeClass } from '@/lib/broadcast';

export function StageBadge({ stage, className }: { stage: string; className?: string }) {
  return (
    <span className={cn('inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold whitespace-nowrap', stageBadgeClass(stage), className)}>
      {stage}
    </span>
  );
}
