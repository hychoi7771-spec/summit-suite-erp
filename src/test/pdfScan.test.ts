import { describe, expect, it } from 'vitest';
import { createPdfTextPayload, pdfTextItemsToString } from '@/lib/pdfScan';

describe('PDF document scanning', () => {
  it('preserves extracted quotation text and line breaks', () => {
    const text = pdfTextItemsToString([
      { str: '영상제작 견적서', hasEOL: true },
      { str: '구성안' },
      { str: '200,000', hasEOL: true },
      { str: '합계' },
      { str: '4,000,000' },
    ]);

    expect(text).toBe('영상제작 견적서\n구성안 200,000\n합계 4,000,000');
  });

  it('sends PDF text without attaching the original PDF that triggered filtering', () => {
    const payload = createPdfTextPayload('insert-quote.pdf', '영상제작 견적서\n합계 4,000,000');

    expect(payload).toEqual({
      filename: 'insert-quote.pdf',
      documentText: '영상제작 견적서\n합계 4,000,000',
      mimeType: 'application/pdf',
    });
    expect(payload.image).toBeUndefined();
  });
});
