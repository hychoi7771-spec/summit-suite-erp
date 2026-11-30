const ROLE_POSITIONS: Record<string, string> = {
  ceo: '대표', general_director: '이사', managing_director: '이사',
  deputy_gm: '부장', md: '차장', assistant_manager: '대리', designer: '디자이너', staff: '사원',
};

// Only legacy (unset) document positions fall back to the account role.
export function expenseVoucherPosition(position: string | null | undefined, role: string | null | undefined): string {
  return position ?? ROLE_POSITIONS[role ?? ''] ?? '';
}