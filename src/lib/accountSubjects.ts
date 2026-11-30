export const ACCOUNT_SUBJECTS = [
  '소모품비',
  '광고선전비',
  '복리후생비',
  '여비교통비',
  '접대비',
  '지급수수료',
  '운반비',
  '통신비',
  '교육훈련비',
  '도서인쇄비',
  '수선비',
  '지급임차료',
  '제품개발비',
  '기타',
] as const;

export type AccountSubject = (typeof ACCOUNT_SUBJECTS)[number];

export function normalizeAccountSubject(value: unknown): AccountSubject | '' {
  if (typeof value !== 'string' || !value.trim()) return '';
  const subject = value.trim();
  return (ACCOUNT_SUBJECTS as readonly string[]).includes(subject)
    ? (subject as AccountSubject)
    : '기타';
}
