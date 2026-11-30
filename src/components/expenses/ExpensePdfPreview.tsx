import { useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { ChevronLeft, ChevronRight, Loader2, ZoomIn, ZoomOut } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** Render authorized PDF bytes locally; browser PDF plugins may be unavailable. */
export function ExpensePdfPreview({ url }: { url: string }) {
  const [document, setDocument] = useState<PDFDocumentProxy | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [zoom, setZoom] = useState(100);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let active = true;
    let task: ReturnType<typeof import('pdfjs-dist')['getDocument']> | undefined;
    setDocument(null);
    setPageNumber(1);
    setLoading(true);
    setError(false);
    void (async () => {
      try {
        const pdfjs = await import('pdfjs-dist');
        if (!active) return;
        pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
        const response = await fetch(url);
        if (!response.ok) throw new Error('PDF download failed');
        const data = new Uint8Array(await response.arrayBuffer());
        if (!active) return;
        task = pdfjs.getDocument({ data });
        const pdf = await task.promise;
        if (active) setDocument(pdf);
      } catch {
        if (active) { setError(true); setLoading(false); }
      }
    })();
    return () => { active = false; void task?.destroy(); };
  }, [url]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!document || !canvas) return;
    let active = true;
    let renderTask: ReturnType<Awaited<ReturnType<PDFDocumentProxy['getPage']>>['render']> | undefined;
    setLoading(true);
    setError(false);
    void (async () => {
      try {
        const page = await document.getPage(pageNumber);
        if (!active) return;
        const viewport = page.getViewport({ scale: 1.8 });
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        renderTask = page.render({ canvas, viewport });
        await renderTask.promise;
        if (active) setLoading(false);
      } catch {
        if (active) { setError(true); setLoading(false); }
      }
    })();
    return () => { active = false; renderTask?.cancel(); };
  }, [document, pageNumber]);

  return (
    <div className="space-y-2 min-w-0">
      <div className="flex items-center gap-1 flex-wrap">
        <Button type="button" size="icon" variant="outline" title="이전 페이지" aria-label="이전 페이지" disabled={!document || pageNumber <= 1} onClick={() => setPageNumber(n => n - 1)}><ChevronLeft className="h-4 w-4" /></Button>
        <span className="text-xs tabular-nums min-w-16 text-center">{document ? `${pageNumber} / ${document.numPages}` : 'PDF'}</span>
        <Button type="button" size="icon" variant="outline" title="다음 페이지" aria-label="다음 페이지" disabled={!document || pageNumber >= document.numPages} onClick={() => setPageNumber(n => n + 1)}><ChevronRight className="h-4 w-4" /></Button>
        <div className="flex-1" />
        <Button type="button" size="icon" variant="outline" title="PDF 축소" aria-label="PDF 축소" disabled={zoom <= 100} onClick={() => setZoom(n => n - 25)}><ZoomOut className="h-4 w-4" /></Button>
        <span className="text-xs tabular-nums w-12 text-center">{zoom}%</span>
        <Button type="button" size="icon" variant="outline" title="PDF 확대" aria-label="PDF 확대" disabled={zoom >= 250} onClick={() => setZoom(n => n + 25)}><ZoomIn className="h-4 w-4" /></Button>
      </div>
      {loading && <div role="status" className="flex items-center justify-center gap-2 text-sm text-muted-foreground py-4"><Loader2 className="h-4 w-4 animate-spin" />PDF 불러오는 중…</div>}
      {error && <p role="alert" className="text-sm text-destructive">PDF를 불러오지 못했습니다. 창을 다시 열거나 위의 새 창에서 열기를 이용해 주세요.</p>}
      <div className="max-h-[28rem] overflow-auto border rounded-md bg-background" hidden={error}>
        <canvas ref={canvasRef} aria-label={`PDF ${pageNumber}페이지 미리보기`} className="block h-auto" style={{ width: `${zoom}%` }} />
      </div>
    </div>
  );
}