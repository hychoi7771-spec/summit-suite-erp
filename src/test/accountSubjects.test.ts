import { describe, expect, it } from 'vitest';
import { normalizeAccountSubject } from '@/lib/accountSubjects';

describe('expense account subjects', () => {
  it('keeps supported detailed accounting subjects', () => {
    expect(normalizeAccountSubject('소모품비')).toBe('소모품비');
    expect(normalizeAccountSubject('광고선전비')).toBe('광고선전비');
    expect(normalizeAccountSubject('복리후생비')).toBe('복리후생비');
    expect(normalizeAccountSubject('여비교통비')).toBe('여비교통비');
  });

  it('uses other for an unsupported suggestion and blank for no suggestion', () => {
    expect(normalizeAccountSubject('알 수 없는 과목')).toBe('기타');
    expect(normalizeAccountSubject(null)).toBe('');
  });
});
