import { Button } from '@/components/ui/button';
import { openReceipt, useSignedReceiptUrl } from '@/lib/receiptUrl';
import { ExternalLink, FileText } from 'lucide-react';
import { ExpensePdfPreview } from './ExpensePdfPreview';

function ExpenseReceiptPreview({ path, index }: { path: string; index: number }) {
  const signedUrl = useSignedReceiptUrl(path);
  const isImage = /\.(png|jpe?g|gif|webp)(?:$|[?#])/i.test(path);
  const isPdf = /\.pdf(?:$|[?#])/i.test(path);

  return (
    <div className={`rounded-lg border bg-muted/20 p-3 space-y-2 min-w-0 ${isPdf ? 'sm:col-span-2' : ''}`}>
      <Button type="button" variant="link" onClick={() => openReceipt(path)} className="h-auto p-0 text-xs text-info inline-flex items-center gap-1">
        <FileText className="h-3.5 w-3.5" />
        첨부 {index + 1} 새 창에서 열기
        <ExternalLink className="h-3 w-3" />
      </Button>
      {signedUrl && isImage && (
        <img src={signedUrl} alt={`지출 첨부 ${index + 1}`} className="rounded-md border max-h-64 max-w-full object-contain" />
      )}
      {signedUrl && isPdf && <ExpensePdfPreview url={signedUrl} />}
    </div>
  );
}

export function ExpenseReceiptList({ urls }: { urls: string[] }) {
  if (urls.length === 0) return null;
  return (
    <div className="space-y-2">
      <div className="text-xs text-muted-foreground">첨부파일 {urls.length}개</div>
      <div className="grid gap-2 sm:grid-cols-2">
        {urls.map((path, index) => <ExpenseReceiptPreview key={path} path={path} index={index} />)}
      </div>
    </div>
  );
}
