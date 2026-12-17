/**
 * 메뉴 노출 설정. 아직 쓰지 않는(데이터 0건) 메뉴를 사이드바와 빠른 이동에서 숨긴다.
 * 라우트와 페이지 코드는 그대로 남아 있어 주소로 직접 들어갈 수 있다.
 * 다시 켜려면 해당 항목을 true로 바꾼다.
 */
export const NAV_MENU_ENABLED: Record<string, boolean> = {
  '/meetings': false,        // 회의록
  '/promotions': false,      // 행사 현황
  '/business-trips': false,  // 출장
  '/one-on-one': false,      // 1:1 피드백
};

export const isNavEnabled = (url: string) => NAV_MENU_ENABLED[url.split('?')[0]] !== false;
