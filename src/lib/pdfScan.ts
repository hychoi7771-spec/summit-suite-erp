export interface ExpenseScanPayload {
  image?: string;
  documentText?: string;
  mimeType: string;
  filename: string;
}

const fileToBase64 = (file: File) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
  reader.onerror = reject;
  reader.readAsDataURL(file);
});

export function pdfTextItemsToString(items: unknown[]): string {
  let text = '';
  for (const item of items) {
    if (!item || typeof item !== 'object' || !('str' in item) || typeof item.str !== 'string') continue;
    text += item.str;
    text += 'hasEOL' in item && item.hasEOL ? '\n' : ' ';
  }
  return text
    .replace(/[ \t]+\n/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function createPdfTextPayload(filename: string, documentText: string): ExpenseScanPayload {
  const text = documentText.trim();
  if (text.length < 5) throw new Error('PDF에서 충분한 텍스트를 찾지 못했습니다.');
  return { filename, documentText: text, mimeType: 'application/pdf' };
}

export async function fileToScanPayloads(file: File): Promise<ExpenseScanPayload[]> {
  if (file.type.startsWith('image/')) {
    return [{ image: await fileToBase64(file), mimeType: file.type, filename: file.name }];
  }
  if (file.type !== 'application/pdf') throw new Error('이미지 또는 PDF 파일만 읽을 수 있습니다.');

  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  const pdf = await loadingTask.promise;

  try {
    const textParts: string[] = [];
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      textParts.push(pdfTextItemsToString(content.items));
      page.cleanup();
    }
    const documentText = textParts.join('\n\n').trim();
    if (documentText.length >= 5) return [createPdfTextPayload(file.name, documentText)];

    if (pdf.numPages > 5) {
      throw new Error('텍스트가 없는 PDF는 5페이지 이하만 자동 인식할 수 있습니다. 페이지를 나누어 올려주세요.');
    }

    const payloads: ExpenseScanPayload[] = [];
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
      const page = await pdf.getPage(pageNumber);
      const viewport = page.getViewport({ scale: 1.6 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      await page.render({ canvas, viewport, background: '#ffffff' }).promise;
      payloads.push({
        image: canvas.toDataURL('image/jpeg', 0.88).split(',')[1] || '',
        mimeType: 'image/jpeg',
        filename: `${file.name.replace(/\.pdf$/i, '')}-${pageNumber}.jpg`,
      });
      canvas.width = 0;
      canvas.height = 0;
      page.cleanup();
    }
    return payloads;
  } finally {
    await loadingTask.destroy();
  }
}
