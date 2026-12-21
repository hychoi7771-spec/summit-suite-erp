import { describe, expect, it } from 'vitest';
import {
  BROADCAST_PROJECT_COLUMNS,
  buildBroadcastMatrix,
  canManageBroadcast,
  countByStage,
  filterBroadcastProjects,
  isActiveStage,
  nextBroadcastId,
  visibilityChangeTargets,
  visibilityState,
} from '@/lib/broadcast';

const p = (id: string, product: string, channel: string, stage: string, extra = {}) =>
  ({ id, corp: '에스에이치푸드', brand: null, product, composition: null, price: null, channel, broadcast_type: null, stage,
    channel_contact: null, recent: null, next_action: null, to_check: null, updated_on: null, folder_url: null, is_visible: true, ...extra });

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

describe('홈쇼핑 방송 공개/숨김', () => {
  const rows = [
    p('B01', '떡국떡', 'NS홈쇼핑', '1 기획'),
    p('B02', '떡국떡', '공영쇼핑', '2 제안', { is_visible: false }),
    p('B03', '가래떡', 'NS홈쇼핑', '2 제안', { is_visible: false }),
  ];
  it('같은 상품의 채널별 상태가 섞여 있으면 일부 숨김이다', () => {
    expect(visibilityState(rows.filter((r) => r.product === '떡국떡'))).toBe('mixed');
    expect(visibilityState(rows.filter((r) => r.product === '가래떡'))).toBe('hidden');
    expect(visibilityState([rows[0]])).toBe('visible');
  });
  it('공개 상태 필터는 공개 건과 숨김 건을 나눈다', () => {
    expect(filterBroadcastProjects(rows, { visibility: 'visible' }).map((r) => r.id)).toEqual(['B01']);
    expect(filterBroadcastProjects(rows, { visibility: 'hidden' }).map((r) => r.id)).toEqual(['B02', 'B03']);
    expect(filterBroadcastProjects(rows, {})).toHaveLength(3);
  });
  it('한 번에 바꿀 때 대상은 상태가 실제로 달라지는 건만이다', () => {
    expect(visibilityChangeTargets(rows, false).map((r) => r.id)).toEqual(['B01']);
    expect(visibilityChangeTargets(rows, true).map((r) => r.id)).toEqual(['B02', 'B03']);
  });
});

import { inProgressChannels, scheduleViewChannels, sameProductVisibilityTargets } from '@/lib/broadcast';

describe('진행 중인 홈쇼핑사', () => {
  const rows = [
    { channel: '현대홈쇼핑', stage: '확인 필요' },
    { channel: 'NS홈쇼핑', stage: '1 기획' },
    { channel: '현대홈쇼핑', stage: '4 방송준비' },
    { channel: 'NS홈쇼핑', stage: '3 거래개설·QA' },
    { channel: 'CJ온스타일', stage: '2 제안' },
    { channel: '공영홈쇼핑', stage: '보류·중단' },
  ];

  it('단계 3~6 방송 건이 하나라도 있는 채널만 진행 중으로 본다', () => {
    expect(inProgressChannels(rows)).toEqual(['현대홈쇼핑', 'NS홈쇼핑']);
    expect(inProgressChannels([{ channel: 'W쇼핑', stage: '5 방송' }, { channel: '홈앤쇼핑', stage: '6 사후관리' }])).toEqual(['W쇼핑', '홈앤쇼핑']);
    expect(inProgressChannels([{ channel: 'W쇼핑', stage: '2 제안' }])).toEqual([]);
  });

  it('기본은 진행 중 채널, 전체를 고르면 모든 채널, 채널 필터가 있으면 그 채널이 우선', () => {
    expect(scheduleViewChannels(rows, 'active')).toEqual(['현대홈쇼핑', 'NS홈쇼핑']);
    expect(scheduleViewChannels(rows, 'all')).toEqual(['현대홈쇼핑', 'NS홈쇼핑', 'CJ온스타일', '공영홈쇼핑']);
    expect(scheduleViewChannels(rows, 'active', 'CJ온스타일')).toEqual(['CJ온스타일']);
  });

  it('숨긴 건이 내려오지 않으면 그 채널은 계산에 들어가지 않는다', () => {
    const staffRows = rows.filter((r) => r.channel !== '현대홈쇼핑');
    expect(inProgressChannels(staffRows)).toEqual(['NS홈쇼핑']);
  });
});

describe('상품 전체 공개 여부 대상', () => {
  const items = [
    { id: 'B01', product: '떡국떡', is_visible: true },
    { id: 'B02', product: '떡국떡', is_visible: false },
    { id: 'B03', product: '떡국떡', is_visible: true },
    { id: 'B06', product: '김치', is_visible: true },
  ];
  it('같은 상품에서 상태가 실제로 바뀔 건만 고른다', () => {
    expect(sameProductVisibilityTargets(items, items[0], false).map((x) => x.id)).toEqual(['B01', 'B03']);
    expect(sameProductVisibilityTargets(items, items[1], true).map((x) => x.id)).toEqual(['B02']);
    expect(sameProductVisibilityTargets(items, items[3], false).map((x) => x.id)).toEqual(['B06']);
  });
});
