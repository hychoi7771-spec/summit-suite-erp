import { describe, expect, it } from 'vitest';
import {
  broadcastIdPrefix, channelCopyDraft, defaultCopyDocIds, sameProductChannelProjects,
} from '@/lib/broadcast';

const source = {
  id: 'B01', corp: '에스에이치푸드', brand: '리타방앗간', product: '오색꽃떡국떡세트', composition: '500g×6봉', price: 39900,
  channel: '현대홈쇼핑', broadcast_type: '데이터방송', stage: '4 방송준비', conditions: '수수료 30%', channel_contact: '윤 MD',
  recent: '회의', next_action: '방송일 확정', to_check: '방송일', updated_on: '2026-12-15', folder_url: 'https://example.com/f',
  is_visible: false,
};

describe('채널 추가 복사', () => {
  it('상품 정보는 가져오고 채널마다 다른 값은 비운다', () => {
    const draft = channelCopyDraft(source, ['B01', 'B02', 'R01'], '2026-12-21');
    expect(draft).toMatchObject({
      corp: '에스에이치푸드', brand: '리타방앗간', product: '오색꽃떡국떡세트', composition: '500g×6봉', price: '39900',
    });
    expect(draft).toMatchObject({
      channel: '', broadcast_type: '', conditions: '', channel_contact: '', recent: '', next_action: '', to_check: '', folder_url: '',
    });
  });
  it('단계는 1 기획, 업데이트일은 오늘로 시작한다', () => {
    const draft = channelCopyDraft(source, ['B01'], '2026-12-21');
    expect(draft.stage).toBe('1 기획');
    expect(draft.updated_on).toBe('2026-12-21');
  });
  it('ID는 에스에이치푸드 B, 리커버리랩코리아 R의 다음 번호다', () => {
    const ids = ['B01', 'B15', 'R01', 'R02', 'D48'];
    expect(broadcastIdPrefix('에스에이치푸드')).toBe('B');
    expect(broadcastIdPrefix('리커버리랩코리아')).toBe('R');
    expect(channelCopyDraft(source, ids, '2026-12-21').id).toBe('B16');
    expect(channelCopyDraft({ ...source, corp: '리커버리랩코리아' }, ids, '2026-12-21').id).toBe('R03');
  });
  it('같은 상품·같은 채널 건만 중복 확인 대상으로 찾는다', () => {
    const projects = [
      { id: 'B01', product: '오색꽃떡국떡세트', channel: '현대홈쇼핑' },
      { id: 'B02', product: '오색꽃떡국떡세트', channel: 'NS홈쇼핑' },
      { id: 'B03', product: '가래떡', channel: '현대홈쇼핑' },
    ];
    expect(sameProductChannelProjects(projects, '오색꽃떡국떡세트', ' 현대홈쇼핑 ').map((p) => p.id)).toEqual(['B01']);
    expect(sameProductChannelProjects(projects, '오색꽃떡국떡세트', '롯데홈쇼핑')).toEqual([]);
    expect(sameProductChannelProjects(projects, '오색꽃떡국떡세트', '')).toEqual([]);
  });
  it('자료 복사의 기본 선택에서 원가 자료는 뺀다', () => {
    const docs = [{ id: 'D01', category: '원가' }, { id: 'D02', category: '기술서' }, { id: 'D03', category: '자료' }];
    expect(defaultCopyDocIds(docs)).toEqual(['D02', 'D03']);
  });
});
