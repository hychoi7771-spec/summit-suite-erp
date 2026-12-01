/** 연차 회기 마감 안내: 마감 전달(마감일 30일 이내)에 표시할 문구를 돌려준다. */
export type LeaveCycle = 'company' | 'hire_anniversary';

/** 적립일수가 0이어도 입사 1년 미만이면 월차 기준이다. */
export function isMonthlyLeavePeriod(hireDate: string | null | undefined, referenceDate: string): boolean {
  if (!hireDate || referenceDate < hireDate) return false;
  const anniversary = new Date(`${hireDate}T00:00:00Z`);
  anniversary.setUTCFullYear(anniversary.getUTCFullYear() + 1);
  return referenceDate < anniversary.toISOString().slice(0, 10);
}

/** 기준일(today)이 속한 회계연도 잔액 행을 우선 선택하고, 없으면 연도별 fallback을 반환한다. */
export function findActiveLeaveBalance<
  T extends { user_id: string; fiscal_start?: string | null; fiscal_end?: string | null },
>(allBalances: T[], fallbackBalances: T[], userId: string, referenceDate: string): T | undefined {
  return (
    allBalances.find(
      b => b.user_id === userId && !!b.fiscal_start && !!b.fiscal_end && b.fiscal_start <= referenceDate && referenceDate < b.fiscal_end,
    ) ?? fallbackBalances.find(b => b.user_id === userId)
  );
}

export function daysUntil(fiscalEnd: string, today: string): number {
  return Math.round((Date.parse(fiscalEnd) - Date.parse(today)) / 86400000);
}

export function leaveExpiryNotice(opts: {
  cycle: LeaveCycle; fiscalEnd?: string | null; today: string; remaining: number; nextTotal?: number;
}): string | null {
  const { cycle, fiscalEnd, today, remaining } = opts;
  if (!fiscalEnd) return null;
  const d = daysUntil(fiscalEnd, today);
  if (d <= 0 || d > 30) return null;
  const left = Math.max(0, Math.round(remaining * 10) / 10);
  const lastDay = new Date(Date.parse(fiscalEnd) - 86400000).toISOString().slice(0, 10);
  if (cycle === 'company') {
    return `11월은 연차 회기 마감월입니다. 잔여 ${left}일은 ${lastDay}에 소멸되고 12월 1일 ${opts.nextTotal ?? 16}일이 새로 생성됩니다(사규: 이월·수당 없음). 휴가가 몰리지 않도록 부서 담당자와 일정을 미리 공유하고 업무 대행자를 지정해 주세요.`;
  }
  return `연차 회기 마감 D-${d}: 잔여 ${left}일은 ${lastDay}에 소멸됩니다(이월·수당 없음). 사용 계획을 담당자와 미리 공유해 업무 공백이 없도록 해주세요.`;
}
