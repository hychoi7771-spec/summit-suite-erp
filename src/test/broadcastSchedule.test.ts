import { describe, expect, it } from 'vitest';
import {
  BroadcastSchedule, buildPrepPlan, ddayLabel, isDuplicatePrepItem, moveScheduleDates,
  recordingShiftCandidates, undatedSchedules, upcomingSchedules, validateScheduleInput,
} from '@/lib/broadcastSchedule';

const s = (id: string, extra: Partial<BroadcastSchedule> = {}): BroadcastSchedule => ({
  id, project_id: 'B13', title: id, kind: '기타', start_date: null, end_date: null, start_time: null, assignee_id: null,
  status: '예정', date_status: '확정', note: null, auto_generated: false, recording_offset_days: null, ...extra,
});
const today = '2026-12-21';

describe('홈쇼핑 방송 일정', () => {
  it('D-day를 오늘 기준으로 표기한다', () => {
    expect(ddayLabel('2026-12-21', today)).toBe('D-day');
    expect(ddayLabel('2026-12-24', today)).toBe('D-3');
    expect(ddayLabel('2026-12-19', today)).toBe('D+2');
  });

  it('다가오는 마감은 지난 미완료와 앞으로 7일 일정만 날짜순으로 보여준다', () => {
    const list = upcomingSchedules([
      s('먼 일정', { start_date: '2026-12-29' }),
      s('7일째', { start_date: '2026-12-28' }),
      s('지난 완료', { start_date: '2026-12-10', status: '완료' }),
      s('지난 미완료', { start_date: '2026-12-10' }),
      s('날짜 미정'),
      s('오늘', { start_date: '2026-12-21' }),
    ], today);
    expect(list.map((x) => x.id)).toEqual(['지난 미완료', '오늘', '7일째']);
  });

  it('날짜 미정 일정을 따로 모은다', () => {
    expect(undatedSchedules([s('a'), s('b', { start_date: today })]).map((x) => x.id)).toEqual(['a']);
  });

  it('NS 준비 일정 기본 목록: 자료 준비(미정), 심의 요청 D-5, 심의 완료 D-2, 녹화 D-day', () => {
    expect(buildPrepPlan('2026-12-24').map((p) => [p.title, p.offset, p.start_date])).toEqual([
      ['방송자료 준비', null, null],
      ['심의 요청', -5, '2026-12-19'],
      ['영상·판넬 심의 완료', -2, '2026-12-22'],
      ['녹화', 0, '2026-12-24'],
    ]);
  });

  it('이미 있는 준비 일정은 중복으로 본다', () => {
    const existing = [s('x', { title: '영상·판넬 심의 완료' }), s('y', { title: '1차 녹화', kind: '녹화' })];
    expect(isDuplicatePrepItem({ title: '영상·판넬 심의 완료', kind: '심의', offset: -2 }, existing)).toBe(true);
    expect(isDuplicatePrepItem({ title: '녹화', kind: '녹화', offset: 0 }, existing)).toBe(true);
    expect(isDuplicatePrepItem({ title: '심의 요청', kind: '심의', offset: -5 }, existing)).toBe(false);
    // 이름을 고쳐 등록한 자동 일정도 다시 만들지 않는다
    const renamed = [s('z', { title: '방송자료 준비(판넬)', kind: '자료준비', auto_generated: true })];
    expect(isDuplicatePrepItem({ title: '방송자료 준비', kind: '자료준비', offset: null }, renamed)).toBe(true);
    expect(isDuplicatePrepItem({ title: '심의 요청', kind: '심의', offset: -5 }, renamed)).toBe(false);
  });

  it('녹화일이 바뀌면 자동 일정만 옮기고, 직접 고친 일정과 완료된 일정은 옮기지 않는다', () => {
    const auto = { auto_generated: true };
    const list = [
      s('rec', { ...auto, kind: '녹화', recording_offset_days: 0, start_date: '2026-12-24' }),
      s('심의 요청', { ...auto, recording_offset_days: -5, start_date: '2026-12-19' }),
      s('직접 고침', { ...auto, recording_offset_days: -2, start_date: '2026-12-23' }),
      s('완료됨', { ...auto, recording_offset_days: -3, start_date: '2026-12-21', status: '완료' }),
      s('자료 준비', { ...auto }),
      s('수동 일정', { start_date: '2026-12-22' }),
      s('다른 방송', { ...auto, project_id: 'B02', recording_offset_days: -5, start_date: '2026-12-19' }),
    ];
    const moved = recordingShiftCandidates(list, 'rec', 'B13', '2026-12-24', '2026-12-28');
    expect(moved.map((m) => [m.schedule.id, m.start_date])).toEqual([['심의 요청', '2026-12-23']]);
    expect(recordingShiftCandidates(list, 'rec', 'B13', '2026-12-24', '2026-12-24')).toEqual([]);
  });

  it('날짜를 옮길 때 종료일도 같은 간격으로 옮긴다', () => {
    expect(moveScheduleDates({ start_date: '2026-12-21', end_date: '2026-12-23' }, '2026-12-25')).toEqual({ start_date: '2026-12-25', end_date: '2026-12-27' });
    expect(moveScheduleDates({ start_date: null, end_date: null }, '2026-12-25')).toEqual({ start_date: '2026-12-25', end_date: null });
  });

  it('잘못된 날짜 입력을 막는다', () => {
    const base = { project_id: 'B13', title: '녹화', start_date: '2026-12-24', end_date: '', start_time: '' };
    expect(validateScheduleInput(base)).toBe('');
    expect(validateScheduleInput({ ...base, title: ' ' })).not.toBe('');
    expect(validateScheduleInput({ ...base, end_date: '2026-12-23' })).not.toBe('');
    expect(validateScheduleInput({ ...base, start_date: '', start_time: '13:30' })).not.toBe('');
    expect(validateScheduleInput({ ...base, start_date: '', end_date: '' })).toBe('');
  });
});

import { groupTimelineByChannel } from '@/lib/broadcastSchedule';
import { sortByChannelProduct } from '@/lib/broadcast';

describe('홈쇼핑사 → 상품 표시 순서', () => {
  const projects = [
    { id: 'B01', product: '가래떡', channel: '현대홈쇼핑' },
    { id: 'B02', product: '떡국떡', channel: 'NS홈쇼핑' },
    { id: 'B03', product: '약과', channel: 'NS홈쇼핑' },
    { id: 'B04', product: '인절미', channel: '롯데홈쇼핑' },
    { id: 'B05', product: '곶감', channel: '공영쇼핑' },
    { id: 'B06', product: '강정', channel: 'NS홈쇼핑' },
  ];
  it('타임라인은 가까운 미완료 일정이 있는 홈쇼핑사부터, 없으면 이름순으로 묶는다', () => {
    const groups = groupTimelineByChannel(projects, [
      s('a', { project_id: 'B03', start_date: '2026-12-24' }),
      s('b', { project_id: 'B01', start_date: '2026-12-22' }),
      s('c', { project_id: 'B04', start_date: '2026-12-20', status: '완료' }),
      s('d', { project_id: 'B05' }),
    ]);
    expect(groups.map((g) => g.channel)).toEqual(['현대홈쇼핑', 'NS홈쇼핑', '공영쇼핑', '롯데홈쇼핑']);
  });
  it('묶음 안의 상품은 가까운 일정순, 그다음 상품명순이다', () => {
    const groups = groupTimelineByChannel(projects, [s('a', { project_id: 'B03', start_date: '2026-12-24' })]);
    expect(groups[0].channel).toBe('NS홈쇼핑');
    expect(groups[0].projects.map((p) => p.product)).toEqual(['약과', '강정', '떡국떡']);
  });
  it('목록 기본 정렬은 홈쇼핑사, 상품 순이다', () => {
    expect(sortByChannelProduct(projects).map((p) => p.id)).toEqual(['B05', 'B04', 'B01', 'B06', 'B02', 'B03']);
  });
});
