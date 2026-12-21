import { describe, expect, it } from 'vitest';
import {
  BROADCAST_PROJECT_COLUMNS,
  buildBroadcastMatrix,
  canManageBroadcast,
  countByStage,
  filterBroadcastProjects,
  isActiveStage,
  nextBroadcastId,
} from '@/lib/broadcast';

const p = (id: string, product: string, channel: string, stage: string, extra = {}) =>
  ({ id, corp: '에스에이치푸드', brand: null, product, composition: null, price: null, channel, broadcast_type: null, stage,
    channel_contact: null, recent: null, next_action: null, to_check: null, updated_on: null, folder_url: null, ...extra });

describe('홈쇼핑 방송 권한', () => {
  it('등록·수정·삭제는 대표와 이사만 할 수 있다', () => {
    expect(canManageBroadcast('ceo')).toBe(true);
    expect(canManageBroadcast('general_director')).toBe(true);
    for (const role of ['staff', 'deputy_gm', 'md', 'designer', 'managing_director', 'assistant_manager', null]) {
      expect(canManageBroadcast(role)).toBe(false);
    }
  });
  it('일반 조회 열 목록에 조건(conditions)이 없다', () => {
    expect(BROADCAST_PROJECT_COLUMNS.split(',').map((c) => c.trim())).not.toContain('conditions');
  });
});

describe('홈쇼핑 방송 현황', () => {
  it('진행 중은 1~6단계만 센다', () => {
    expect(['1 기획', '2 제안', '3 거래개설·QA', '4 방송준비', '5 방송', '6 사후관리'].every(isActiveStage)).toBe(true);
    expect(isActiveStage('보류·중단')).toBe(false);
    expect(isActiveStage('확인 필요')).toBe(false);
  });
  it('단계별 건수를 정해진 순서로 센다', () => {
    const counts = countByStage([p('B01', 'a', 'x', '2 제안'), p('B02', 'a', 'y', '2 제안'), p('B03', 'b', 'x', '확인 필요')]);
    expect(counts.find((c) => c.stage === '2 제안')?.count).toBe(2);
    expect(counts.find((c) => c.stage === '확인 필요')?.count).toBe(1);
    expect(counts.find((c) => c.stage === '5 방송')?.count).toBe(0);
  });
  it('같은 상품·채널의 방송유형이 다른 건은 한 칸에 모두 들어간다', () => {
    const m = buildBroadcastMatrix([
      p('B02', '오색꽃떡국떡세트', 'NS홈쇼핑', '3 거래개설·QA', { broadcast_type: '데이터방송' }),
      p('B14', '오색꽃떡국떡세트', 'NS홈쇼핑', '1 기획', { broadcast_type: 'TV라이브(녹화·심야 고정 노출)' }),
      p('B01', '오색꽃떡국떡세트', '현대홈쇼핑', '4 방송준비'),
    ]);
    expect(m.products).toEqual(['오색꽃떡국떡세트']);
    expect(m.channels).toEqual(['NS홈쇼핑', '현대홈쇼핑']);
    expect(m.cell('오색꽃떡국떡세트', 'NS홈쇼핑').map((x) => x.id)).toEqual(['B02', 'B14']);
    expect(m.cell('오색꽃떡국떡세트', 'W쇼핑')).toEqual([]);
  });
  it('법인·채널·단계 필터와 검색을 함께 적용한다', () => {
    const rows = [p('B01', '떡국', 'NS홈쇼핑', '2 제안'), p('B02', '김치', 'NS홈쇼핑', '1 기획'), p('R01', '크림', '홈앤쇼핑', '1 기획', { corp: '리커버리랩코리아' })];
    expect(filterBroadcastProjects(rows, { channel: 'NS홈쇼핑', stage: '1 기획' }).map((r) => r.id)).toEqual(['B02']);
    expect(filterBroadcastProjects(rows, { corp: '리커버리랩코리아' }).map((r) => r.id)).toEqual(['R01']);
    expect(filterBroadcastProjects(rows, { q: '떡국' }).map((r) => r.id)).toEqual(['B01']);
  });
  it('새 ID는 같은 머리글자의 다음 번호다', () => {
    expect(nextBroadcastId(['B01', 'B15', 'R02'], 'B')).toBe('B16');
    expect(nextBroadcastId(['D48'], 'D')).toBe('D49');
    expect(nextBroadcastId([], 'B')).toBe('B01');
  });
});
