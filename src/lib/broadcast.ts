export const BROADCAST_STAGES = [
  '1 기획',
  '2 제안',
  '3 거래개설·QA',
  '4 방송준비',
  '5 방송',
  '6 사후관리',
  '보류·중단',
  '확인 필요',
] as const;
export type BroadcastStage = (typeof BROADCAST_STAGES)[number];

export const BROADCAST_DOC_CATEGORIES = ['원가', '기술서', '자료'] as const;
export type BroadcastDocCategory = (typeof BROADCAST_DOC_CATEGORIES)[number];

/** 일반 직원에게도 내려가는 열. conditions는 관리자 전용 경로로만 읽는다. */
export const BROADCAST_PROJECT_COLUMNS =
  'id, corp, brand, product, composition, price, channel, broadcast_type, stage, channel_contact, recent, next_action, to_check, updated_on, folder_url, is_visible, created_at, updated_at';

export interface BroadcastProject {
  id: string;
  corp: string;
  brand: string | null;
  product: string;
  composition: string | null;
  price: number | null;
  channel: string;
  broadcast_type: string | null;
  stage: string;
  /** 관리자에게만 채워진다. */
  conditions?: string | null;
  channel_contact: string | null;
  recent: string | null;
  next_action: string | null;
  to_check: string | null;
  updated_on: string | null;
  folder_url: string | null;
  /** 전체 공개 여부. 숨김(false) 건은 관리자에게만 내려온다. */
  is_visible: boolean;
}

export interface BroadcastDoc {
  id: string;
  project_id: string;
  category: string;
  title: string;
  note: string | null;
  doc_date: string | null;
  url: string | null;
}

const ADMIN_ROLES = new Set(['ceo', 'general_director']);
/** 등록·수정·삭제와 조건·원가 자료 열람은 관리자(대표, 이사)만 */
export const canManageBroadcast = (role: string | null | undefined) => ADMIN_ROLES.has(role ?? '');

/** 진행 중 = 1 기획 ~ 6 사후관리. 보류·중단과 확인 필요는 제외한다. */
export const isActiveStage = (stage: string) => /^[1-6] /.test(stage);

export const stageBadgeClass = (stage: string): string => {
  switch (stage) {
    case '1 기획': return 'bg-muted text-foreground border-border';
    case '2 제안': return 'bg-info/10 text-info border-info/30';
    case '3 거래개설·QA': return 'bg-warning/15 text-foreground border-warning/40';
    case '4 방송준비': return 'bg-primary/10 text-primary border-primary/30';
    case '5 방송': return 'bg-success/15 text-success border-success/40';
    case '6 사후관리': return 'bg-secondary text-secondary-foreground border-border';
    case '보류·중단': return 'bg-destructive/10 text-destructive border-destructive/30';
    default: return 'bg-card text-muted-foreground border-dashed border-muted-foreground/50';
  }
};

export const stageBarClass = (stage: string): string => {
  switch (stage) {
    case '2 제안': return 'bg-info';
    case '3 거래개설·QA': return 'bg-warning';
    case '4 방송준비': return 'bg-primary';
    case '5 방송': return 'bg-success';
    case '보류·중단': return 'bg-destructive';
    default: return 'bg-muted-foreground/50';
  }
};

export function countByStage(projects: Pick<BroadcastProject, 'stage'>[]) {
  return BROADCAST_STAGES.map((stage) => ({ stage, count: projects.filter((p) => p.stage === stage).length }));
}

const uniqueInOrder = (values: string[]) => Array.from(new Set(values));

/** 상품×채널 표. 같은 상품·채널에 여러 건이 있으면 한 칸에 모두 담는다. */
export function buildBroadcastMatrix<T extends Pick<BroadcastProject, 'id' | 'product' | 'channel'>>(projects: T[]) {
  const products = uniqueInOrder(projects.map((p) => p.product));
  const channels = uniqueInOrder(projects.map((p) => p.channel));
  const cells = new Map<string, T[]>();
  for (const p of projects) {
    const key = `${p.product}\u0000${p.channel}`;
    cells.set(key, [...(cells.get(key) ?? []), p]);
  }
  return {
    products,
    channels,
    cell: (product: string, channel: string) => cells.get(`${product}\u0000${channel}`) ?? [],
  };
}

export interface BroadcastFilters { corp?: string; channel?: string; stage?: string; q?: string; visibility?: string }

export function filterBroadcastProjects<T extends BroadcastProject>(projects: T[], f: BroadcastFilters) {
  const q = (f.q ?? '').trim().toLowerCase();
  return projects.filter((p) => {
    if (f.corp && p.corp !== f.corp) return false;
    if (f.channel && p.channel !== f.channel) return false;
    if (f.stage && p.stage !== f.stage) return false;
    if (f.visibility === 'visible' && !p.is_visible) return false;
    if (f.visibility === 'hidden' && p.is_visible) return false;
    if (!q) return true;
    return [p.id, p.corp, p.brand, p.product, p.composition, p.channel, p.broadcast_type, p.channel_contact, p.recent, p.next_action, p.to_check]
      .some((v) => (v ?? '').toLowerCase().includes(q));
  });
}

/** 같은 머리글자의 가장 큰 번호 다음 값. 예: B15 → B16, D48 → D49 */
export function nextBroadcastId(ids: string[], prefix: string) {
  const max = ids.reduce((m, id) => {
    const match = id.match(/^([A-Z])(\d+)$/);
    return match && match[1] === prefix ? Math.max(m, Number(match[2])) : m;
  }, 0);
  return `${prefix}${String(max + 1).padStart(2, '0')}`;
}

export const formatBroadcastPrice = (price: number | null | undefined) =>
  price == null ? '-' : `${price.toLocaleString('ko-KR')}원`;

export const isSafeUrl = (url: string | null | undefined) => !!url && /^https?:\/\//i.test(url);

export type BroadcastVisibilityState = 'visible' | 'hidden' | 'mixed';
export const VISIBILITY_LABEL: Record<BroadcastVisibilityState, string> = {
  visible: '전체 공개', hidden: '숨김', mixed: '일부 숨김',
};

/** 여러 건(같은 상품의 채널별 건 등)의 공개 상태. 섞여 있으면 mixed */
export function visibilityState(projects: Pick<BroadcastProject, 'is_visible'>[]): BroadcastVisibilityState {
  const hidden = projects.filter((p) => !p.is_visible).length;
  if (hidden === 0) return 'visible';
  return hidden === projects.length ? 'hidden' : 'mixed';
}

/** 공개 여부를 바꿀 때 실제로 상태가 달라지는 건만 고른다 */
export function visibilityChangeTargets<T extends Pick<BroadcastProject, 'is_visible'>>(projects: T[], visible: boolean): T[] {
  return projects.filter((p) => p.is_visible !== visible);
}
