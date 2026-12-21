-- 홈쇼핑 방송 관리: 프로젝트·연결 자료 테이블, 권한, 초기 데이터

CREATE OR REPLACE FUNCTION public.is_broadcast_admin()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT auth.uid() IS NOT NULL
    AND (public.has_role(auth.uid(), 'ceo'::public.app_role)
      OR public.has_role(auth.uid(), 'general_director'::public.app_role));
$$;
REVOKE ALL ON FUNCTION public.is_broadcast_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_broadcast_admin() TO authenticated, service_role;

CREATE TABLE public.broadcast_projects (
  id text PRIMARY KEY CHECK (id ~ '^[A-Z][0-9]{2,}$'),
  corp text NOT NULL,
  brand text,
  product text NOT NULL,
  composition text,
  price integer CHECK (price IS NULL OR price >= 0),
  channel text NOT NULL,
  broadcast_type text,
  stage text NOT NULL CHECK (stage IN ('1 기획','2 제안','3 거래개설·QA','4 방송준비','5 방송','6 사후관리','보류·중단','확인 필요')),
  conditions text,
  channel_contact text,
  recent text,
  next_action text,
  to_check text,
  updated_on date,
  folder_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
COMMENT ON COLUMN public.broadcast_projects.conditions IS '수수료·매입가·정액 조건. 관리자 전용: authenticated 역할에는 열 조회 권한이 없고 broadcast_project_conditions()로만 읽는다.';

-- conditions 열은 일반 조회 권한에서 제외한다 (열 단위 권한)
REVOKE ALL ON public.broadcast_projects FROM PUBLIC, anon, authenticated;
GRANT SELECT (id, corp, brand, product, composition, price, channel, broadcast_type, stage, channel_contact, recent, next_action, to_check, updated_on, folder_url, created_at, updated_at) ON public.broadcast_projects TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.broadcast_projects TO authenticated;
GRANT ALL ON public.broadcast_projects TO service_role;

ALTER TABLE public.broadcast_projects ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff can view broadcast projects" ON public.broadcast_projects
  FOR SELECT TO authenticated USING (public.is_approved_staff() OR public.is_broadcast_admin());
CREATE POLICY "Admins can insert broadcast projects" ON public.broadcast_projects
  FOR INSERT TO authenticated WITH CHECK (public.is_broadcast_admin());
CREATE POLICY "Admins can update broadcast projects" ON public.broadcast_projects
  FOR UPDATE TO authenticated USING (public.is_broadcast_admin()) WITH CHECK (public.is_broadcast_admin());
CREATE POLICY "Admins can delete broadcast projects" ON public.broadcast_projects
  FOR DELETE TO authenticated USING (public.is_broadcast_admin());

CREATE TRIGGER update_broadcast_projects_updated_at BEFORE UPDATE ON public.broadcast_projects
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 관리자만 조건(conditions)을 읽는 경로
CREATE OR REPLACE FUNCTION public.broadcast_project_conditions()
RETURNS TABLE (id text, conditions text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.id, p.conditions FROM public.broadcast_projects p WHERE public.is_broadcast_admin();
$$;
REVOKE ALL ON FUNCTION public.broadcast_project_conditions() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.broadcast_project_conditions() TO authenticated, service_role;

CREATE TABLE public.broadcast_docs (
  id text PRIMARY KEY CHECK (id ~ '^[A-Z][0-9]{2,}$'),
  project_id text NOT NULL REFERENCES public.broadcast_projects(id) ON UPDATE CASCADE ON DELETE CASCADE,
  category text NOT NULL CHECK (category IN ('원가','기술서','자료')),
  title text NOT NULL,
  note text,
  doc_date date,
  url text
);
CREATE INDEX broadcast_docs_project_id_idx ON public.broadcast_docs (project_id);

REVOKE ALL ON public.broadcast_docs FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.broadcast_docs TO authenticated;
GRANT ALL ON public.broadcast_docs TO service_role;

ALTER TABLE public.broadcast_docs ENABLE ROW LEVEL SECURITY;
-- 원가 자료는 관리자에게만 내려간다
CREATE POLICY "Staff can view non-cost broadcast docs" ON public.broadcast_docs
  FOR SELECT TO authenticated
  USING (public.is_broadcast_admin() OR (public.is_approved_staff() AND category <> '원가'));
CREATE POLICY "Admins can insert broadcast docs" ON public.broadcast_docs
  FOR INSERT TO authenticated WITH CHECK (public.is_broadcast_admin());
CREATE POLICY "Admins can update broadcast docs" ON public.broadcast_docs
  FOR UPDATE TO authenticated USING (public.is_broadcast_admin()) WITH CHECK (public.is_broadcast_admin());
CREATE POLICY "Admins can delete broadcast docs" ON public.broadcast_docs
  FOR DELETE TO authenticated USING (public.is_broadcast_admin());

-- 초기 데이터 (broadcast_projects.csv 17행, broadcast_docs.csv 48행)
INSERT INTO public.broadcast_projects (id, corp, brand, product, composition, price, channel, broadcast_type, stage, conditions, channel_contact, recent, next_action, to_check, updated_on, folder_url) VALUES
  ('B01', '에스에이치푸드', '리타방앗간', '오색꽃떡국떡세트', '오색꽃떡국떡 500g×6봉(3kg) + 더편한 사골농축액 6봉', 39900, '현대홈쇼핑', '데이터방송', '4 방송준비', NULL, '윤석우 MD', '12/07 작년 방송 분석·사전제작회의 자료 / 12/09 가온푸드 QA 서류 수령 / 12/14 사전제작회의 반영 핸드판넬·피켓 수정본, 뷰티컷·누끼·로고, 인서트 영상(스튜디오블랙) mxf 송부', '방송일 확정 · 판넬·영상 MD 피드백 반영', '방송일', '2026-12-15', 'https://drive.google.com/drive/folders/1K6PtGc1K7Hz6C7ac19jT8Q-14YZzvlxk'),
  ('B02', '에스에이치푸드', '리타방앗간', '오색꽃떡국떡세트', '오색꽃떡국떡 500g×6봉(3kg) + 더편한 사골농축액 15g×6팩 (방송 중 4팩 추가, 총 10팩) — 12/21 변경', 38900, 'NS홈쇼핑', '데이터방송', '3 거래개설·QA', '수수료 31%(데이터방송 가공식품)', '신정호 대리(TC식품팀)', '12/08 거래개설 서류 송부 / 12/10 QA 정보(유통사·제조원) 회신 / 12/16 QA 진행안내 수신(녹화 예정 12월 말~1월 초) / 12/18 NS TV라이브팀 녹화·심야 고정 노출 프로젝트(B14) 병행 결정 / 12/21 구성·판매가 변경(6봉+6팩, 방송 중 +4팩, 38,900원), 방송자료 전달용 폴더 정리 — 웹기술서·썸네일 수정, 판넬·네임택 수정 시안', 'QA 서류 제출 확인 → 떡국떡 품목제조보고서·제조원 중소기업확인서·거래계약서 확보 → 판넬·웹기술서 디자이너 최종 → 녹화 D-2 전 심의 완료', 'QA 서류 제출기한(안내 12/21) · 이 상품 담당 MD·PD·심의 · 녹화일 · 인서트 2편 18팩 표기 여부 · NS 배송비·포장 조건', '2026-12-21', 'https://drive.google.com/drive/folders/1d7_aSEvRTWsr-wlCw_qhTRjB6mj7lPcE'),
  ('B03', '에스에이치푸드', '리타방앗간', '오색꽃떡국떡세트', '오색꽃떡국떡 500g×6봉(3kg) + 더편한 사골농축액 6봉', 39900, 'W쇼핑', NULL, '2 제안', NULL, '손예찬 과장(상품4팀)', '10/28 오색꽃떡국세트 제안', 'MD 회신 확인', '진행 결과', '2026-12-15', 'https://drive.google.com/drive/folders/1ZrAzcdkUPDd3UgUCoXtM8FDzq4-4_eFn'),
  ('B04', '에스에이치푸드', '리타방앗간', '오색꽃떡국떡세트', '오색꽃떡국떡 500g×6봉(3kg) + 더편한 사골농축액 6봉', 39900, '신세계TV쇼핑', NULL, '2 제안', NULL, NULL, '11/17 파트너사이트(입점계약시스템) 회원가입부터 진행 결정', '입점계약시스템에 제안 등록', '가입·제안 완료 여부', '2026-12-15', 'https://drive.google.com/drive/folders/1ZrAzcdkUPDd3UgUCoXtM8FDzq4-4_eFn'),
  ('B05', '에스에이치푸드', '리타방앗간', '오색꽃떡국떡세트', '3kg / 세트 상품기술서 2종', NULL, 'CJ온스타일', NULL, '2 제안', NULL, NULL, '11/13 CJ온스타일용 상품기술서 2종 작성(드라이브 파일 기준)', '제안 여부·담당 확인', '제안 진행 여부', '2026-12-15', 'https://drive.google.com/drive/folders/1K6PtGc1K7Hz6C7ac19jT8Q-14YZzvlxk'),
  ('B06', '에스에이치푸드', '리타방앗간', '동백포기김치', NULL, NULL, '현대홈쇼핑', '데이터방송', '확인 필요', NULL, NULL, '10/26 프로젝트 폴더 생성', '진행 단계 확인', '단계·구성·가격', '2026-12-15', 'https://drive.google.com/drive/folders/15XXWBi9NAUnzdVNszflOYHy-O-SDE0we'),
  ('B07', '에스에이치푸드', '리타방앗간 외', '2027 설 제안 6품목', '떡 모음(현대 5종 세트+오색꽃떡국떡 1봉) / 쑥버무리 4+쑥현미가래떡 4 / 동백포기김치 / 남도본가 시래기 추어탕 500g×12팩 39900 / 들기름 / 진해양봉 꿀', NULL, '공영홈쇼핑', 'TV', '2 제안', '수수료 24%', '윤다솜 MD(가공식품팀)', '11/26 상품기술서 4건 + 제안가능 2건 메일', 'MD 회신 확인', '회신 여부', '2026-12-15', 'https://drive.google.com/drive/folders/1hEQPDYNz5m8I6aGYETThGhnyqVLjvfE7'),
  ('B08', '에스에이치푸드', '리타방앗간 외', 'NS 설 제안 4품목', '떡 5종 100개 49900 / 남도본가 시래기 추어탕 10팩 45900 / 가래떡 4종 8봉 39900 / 동백포기김치 포기 8kg(동인푸드)', NULL, 'NS홈쇼핑', 'TV', '2 제안', '수수료 32% (가래떡 원가는 33% 기준) / 정액: 완특 1200만+15% · 반특 600~800만+25%', NULL, '12/01 NS MD 미팅 후 NS용 가격·구성 확정 / 12/11 가래떡 4종 세트 제안서 강희구 과장(SB상품팀) 송부 → 가래떡은 B13으로 분리(QA 진행)', '떡 5종·추어탕·동백포기김치 NS 제안 발송', '나머지 3품목 발송 여부', '2026-12-15', 'https://drive.google.com/drive/folders/1s3ZGwduwYaM6WIHEyc4SMwaVjXvfBOYF'),
  ('B09', '에스에이치푸드', '미정', '건강즙 제안', '우선: 여주즙·도라지생강청·상황버섯 진액 / 후보: 황칠진액·다슬기진액·쌍화차·잉어즙·장어진액', NULL, '공영홈쇼핑', NULL, '1 기획', '수수료 24%', '윤다솜 MD(가공식품팀)', '12/03 후보 리스트 정리 시작 / 12/08 상황버섯 진액 개발 필요 판단 / 12/15 장어진액·도라지생강청 후보 추가, 우선 3품목 선정', '우선 3품목 제조사 견적 요청 · 진행 법인 결정', '진행 법인 · 제조사 · 공급가', '2026-12-15', 'https://drive.google.com/drive/folders/1HH-KZl_RMLUrmqt09sAX99LZnKbXhHTg'),
  ('B10', '에스에이치푸드', '리타방앗간', '우리쌀 떡 5종 세트', '100개', 49900, '현대홈쇼핑', '데이터방송', '확인 필요', NULL, NULL, '2026-08 데이터방송 런칭 기획', '실적·현재 상태 확인', '방송 여부·실적', '2026-12-15', NULL),
  ('R01', '리커버리랩코리아', '닥터피네젠', '크림(피네젠 연고 크림 / 트리플 리페어 크림)', '미정', NULL, '홈앤쇼핑', 'TV(뷰티)', '1 기획', NULL, '뷰티·화장품 팀장 / 담당 MD', '12/10 테이블 미팅 — 런칭 협의 시작', '회사소개서 리뉴얼(가격·구성 비노출) / 샘플링·임상 진행', '런칭 상품·구성·가격·OEM(코스리거 아쿠아씰)', '2026-12-15', 'https://drive.google.com/drive/folders/13FC-kS4oJO2lFCut9FiSLmTUEx_HfIzt'),
  ('R02', '리커버리랩코리아', '코쿤(Cocoon)', '커피스크럽·바디버터 세트', '커피 스크럽 2 + 바디 버터 2', NULL, '롯데홈쇼핑 외 TV·T커머스', NULL, '2 제안', '희망공급가는 수수료 40% 기준', NULL, '11/16 롯데홈쇼핑 제안 / 11/17 공영 제외 각사 입점사이트 제안', '각사 회신 확인', '국내 수입 2027 예정 — 공급 시점', '2026-12-15', 'https://drive.google.com/drive/folders/16ejUxlfQaLnPcOOP_CIQF6HCb8mTgDEU'),
  ('B11', '에스에이치푸드', '리타방앗간', '남도본가 시래기 추어탕', '미정', NULL, '인포모셜홈쇼핑', '인포모셜(공급사)', '1 기획', '공급사 역할 / 매입 팩당 2,050원(VAT 포함)', NULL, '12/11 프로젝트 등록', '판매사·공급 조건 확인', '판매사·공급가·구성·방송 일정', '2026-12-15', 'https://drive.google.com/drive/folders/1fh9zcQ8wyzm0CDn9_MRM77lehce37qLt'),
  ('B12', '에스에이치푸드', '리타방앗간', '남도본가 시래기 추어탕', '미정', NULL, 'NS홈쇼핑', '데이터방송', '1 기획', '수수료 31%(데이터방송 가공식품)', NULL, '12/11 프로젝트 등록 — 2027년 5월 말 런칭 목표', '5월 말 런칭 역산 일정 수립', '구성·판매가·담당 MD', '2026-12-15', 'https://drive.google.com/drive/folders/1c0KkAIISIgErBMo0gvdz26vCs7GoZ-WF'),
  ('B13', '에스에이치푸드', '리타방앗간', '우리쌀 가래떡 세트', '쑥현미 3봉 + 귀리품은 현미 3봉 + 우리쌀 2봉 = 8봉 80개(4kg, 냉동) — 12/18 변경', 38900, 'NS홈쇼핑', 'TV라이브(녹화·심야 고정 노출)', '3 거래개설·QA', '수수료 33% 확정(12/14)', '강희구 과장(SB상품팀) / QA 이호민 차장(QA1팀)', '12/11 4종 세트 제안서 송부 / 12/14 구성·판매가·수수료 확정, QA 진행안내 수신 → 안성떡방에 실사 일정 전달 / 12/18 녹화 후 심야 시간대 고정 노출 컨셉 확인, 데이터방송(B15) 병행 런칭 결정', 'QA 서류 제출 → 12/24(목) 13:30 녹화 → 방송 D-10 시제품 1세트 발송(대전 NS식품안전연구소)', '심야 고정 편성 시작일·시간대 · 12/18 변경 구성 기준 원가 재계산', '2026-12-18', 'https://drive.google.com/drive/folders/1_nFUK4JrybtTMkc3iv4k2WPPDsNt-sPt'),
  ('B14', '에스에이치푸드', '리타방앗간', '오색꽃떡국떡세트', '미확정 — 데이터방송(B02) 구성에서 변경 예정', NULL, 'NS홈쇼핑', 'TV라이브(녹화·심야 고정 노출)', '1 기획', '미확정', 'NS TV라이브팀', '12/18 데이터방송 런칭(B02)과 병행해 TV라이브팀 녹화·심야 고정 노출 프로젝트로 진행 결정', '구성·판매가 확정 → 녹화 일정 협의', '구성·판매가·수수료·담당 MD·녹화일·편성 시간대 / QA를 B02와 공용으로 쓸 수 있는지', '2026-12-18', 'https://drive.google.com/drive/folders/1v-NtTSVYqUxKVDeImtXCc0sEh-2ZWmgb'),
  ('B15', '에스에이치푸드', '리타방앗간', '우리쌀 가래떡 세트', '미확정 — 라이브(B13) 구성 참고', NULL, 'NS홈쇼핑', '데이터방송', '1 기획', '미확정', NULL, '12/18 라이브 방송(B13)과 병행해 데이터방송 런칭 결정', '구성·판매가 확정 → 데이터방송 담당 MD 확인', '구성·판매가·수수료·담당 MD·런칭일 / QA를 B13과 공용으로 쓸 수 있는지', '2026-12-18', 'https://drive.google.com/drive/folders/1BJ3abi4Cejvqhktu0on2Rspmjw2mrccL')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.broadcast_docs (id, project_id, category, title, note, doc_date, url) VALUES
  ('D01', 'B01', '원가', '현대홈쇼핑 오색꽃떡국세트 원가분석', '최신', '2026-12-10', 'https://drive.google.com/file/d/1B5cJQB5s3UF9DgsGa-pJ8kj36yQxdorP/view'),
  ('D02', 'B01', '원가', '현대홈쇼핑 오색꽃떡국세트 원가분석 (11/03 기준)', '비교용', '2026-12-10', 'https://drive.google.com/file/d/1xiNW2jzcUvBIusHgLuTSF53GFcGPM5V8/view'),
  ('D03', 'B01', '원가', '현대홈쇼핑 데이터방송 떡국세트 확정원가', '구글 시트', '2026-11-03', 'https://docs.google.com/spreadsheets/d/14T4xezjrZDYyhhSo87JfxKaCaXRXLp0N7yDpaAC8Fp8/edit'),
  ('D04', 'B02', '원가', 'NS홈쇼핑 오색꽃떡국세트 원가분석', NULL, '2026-12-07', 'https://drive.google.com/file/d/1tkG1fxaIrQpN_b4BrbzH2vOCzVfryn6z/view'),
  ('D05', 'B08', '원가', 'NS홈쇼핑 가래떡4종세트 8봉 원가표', '수수료 33% 기준', '2026-12-11', 'https://drive.google.com/file/d/1OIdJzthP1jKNs-raF72R_Ft7pDk8zo14/view'),
  ('D06', 'B08', '원가', 'NS홈쇼핑 제안상품 원가마진분석', '정액 조건 반영본', '2026-12-01', 'https://drive.google.com/file/d/1u_j_3T5bqtCoMAwXzFM-AiT6NPc1NJ3J/view'),
  ('D07', 'R02', '원가', '코쿤 롯데원TV·NS데이터 특약원가분석', '최신', '2026-12-07', 'https://drive.google.com/file/d/1EVhbsMPM52FxB2vxTygH4AqXK4kfi_Kk/view'),
  ('D08', 'R02', '원가', '코쿤 롯데원TV·NS데이터 원가분석', NULL, '2026-12-07', 'https://drive.google.com/file/d/17rllP2LKiSpIJw9JcMR06pPqU3-7Mg7z/view'),
  ('D09', 'R02', '원가', '코쿤 홈쇼핑 원가분석', NULL, '2026-12-03', 'https://drive.google.com/file/d/1OnZP-i009NQrXqZhM74tbSdPAjnk_W6d/view'),
  ('D10', 'B01', '기술서', '오색꽃떡국떡 상품기술서 현대홈쇼핑 QA수정 v5 (봉지표시기준)', 'pptx · 제출용', '2026-12-08', 'https://drive.google.com/file/d/18Eow3ckoKyzKv5d-vpoBIZHHoQhT2Vi_/view'),
  ('D11', 'B02', '기술서', 'NS홈쇼핑 오색꽃떡국떡세트 사골6팩 상품기술서', 'pdf', '2026-12-07', 'https://drive.google.com/file/d/1EZzcz_dZSPreRcVwcl1LOvFiXHyouGnl/view'),
  ('D12', 'B02', '기술서', 'NS홈쇼핑 오색꽃떡국떡세트 사골6팩 상품기술서', 'pptx', '2026-12-07', 'https://drive.google.com/file/d/1aADRDd6SChyJalW3SeaROQTZ5LlqSCAR/view'),
  ('D13', 'B04', '기술서', '신세계쇼핑 오색꽃떡국떡세트 사골6팩 상품기술서', 'pdf', '2026-12-09', 'https://drive.google.com/file/d/1DaSD7H4JdFDaybufqGptGQiy2nKbdJBl/view'),
  ('D14', 'B04', '기술서', '신세계쇼핑 오색꽃떡국떡세트 사골6팩 상품기술서', 'pptx', '2026-12-09', 'https://drive.google.com/file/d/1FrPBfrBf7wGKY9Z3w_xznIn8YO77vAEi/view'),
  ('D15', 'B05', '기술서', 'CJ온스타일 오색꽃떡국떡세트 상품기술서', 'pdf', '2026-11-13', 'https://drive.google.com/file/d/1Mh4fWZl7QNnXEw2-vjpFkZX_d-m-kXOS/view'),
  ('D16', 'B05', '기술서', 'CJ온스타일 오색꽃떡국떡 3kg 상품기술서', 'pdf', '2026-11-13', 'https://drive.google.com/file/d/1Icy0HS8Av7hl6CZLYEo1cCsaz6RzERwi/view'),
  ('D17', 'B07', '기술서', '리타방앗간 인기떡6종세트 공영홈쇼핑 상품기술서 v5', 'pptx', '2026-11-26', 'https://drive.google.com/file/d/1iUiGBe-1I6t2Dp0-9qOt5EK9NkUtAw23/view'),
  ('D18', 'B07', '기술서', '쑥버무리·쑥현미가래떡 공영홈쇼핑 상품기술서 v16', 'pptx', '2026-11-26', 'https://drive.google.com/file/d/1WPhjJAt7WIcv4c_WHDUxEnH0FPVxv4cl/view'),
  ('D19', 'B08', '기술서', 'NS홈쇼핑 우리쌀가래떡4종세트 상품기술서 최종', 'pdf', '2026-12-11', 'https://drive.google.com/file/d/1HL3PjlwAQQDHFZpNK83ptk73jmno6f_K/view'),
  ('D20', 'B08', '기술서', 'NS홈쇼핑 인기떡5종세트 상품기술서', 'pptx', '2026-12-01', 'https://drive.google.com/file/d/1xhA-hw0p_soJUyMb8flV8Hgs4duNEKmu/view'),
  ('D21', 'B08', '기술서', 'NS홈쇼핑 동백포기김치 8kg 상품기술서', 'pdf', '2026-12-01', 'https://drive.google.com/file/d/1uzHtee1w9pfL9mKVMuodeNXD-I4ORpRP/view'),
  ('D22', 'B08', '기술서', 'NS홈쇼핑 남도본가시래기추어탕 상품기술서', 'pptx', '2026-12-01', 'https://drive.google.com/file/d/1AuCxKjjzhbAq57tlko2sFv5Dw0RS9zYN/view'),
  ('D23', 'B11', '기술서', '리타방앗간 함평본가추어탕 상품기술서 (인포모셜)', 'pptx', '2026-12-02', 'https://drive.google.com/file/d/1UCkeuIMvSy6nvFM0i3MmK64xmJpIT1-Y/view'),
  ('D24', 'B12', '기술서', 'NS홈쇼핑 남도본가시래기추어탕 상품기술서', 'TV 설 제안본 — 데이터방송용은 아직 없음', '2026-12-01', 'https://drive.google.com/file/d/1AuCxKjjzhbAq57tlko2sFv5Dw0RS9zYN/view'),
  ('D25', 'R02', '기술서', '코쿤 상품기술서 구성증량 v16', 'pptx', '2026-12-08', 'https://drive.google.com/file/d/1fK4bayKaTwPJk_mir_joKuUFiraVxITD/view'),
  ('D26', 'B01', '자료', '오색꽃떡국 현대방송 사전제작회의자료', 'pptx', '2026-12-07', 'https://drive.google.com/file/d/11wCMJwox1Lq4SWHgqaV7B5YHchRrJRg-/view'),
  ('D27', 'B01', '자료', '오색꽃떡국 현대방송 작년방송분석 준비안', 'pptx', '2026-12-07', 'https://drive.google.com/file/d/1_DYSFxiLuQfFu4V9gCW-nnZLeBIr-6y3/view'),
  ('D28', 'B01', '자료', '인서트 제작의뢰서 (스튜디오블랙)', '구글 문서', '2026-11-03', 'https://docs.google.com/document/d/1Ymx3wqyuwaiR3zlFVy_KMmZlQ2j4e0eWfy1hthZtvrE/edit'),
  ('D29', 'B01', '자료', '제조사 QA 서류 (아이케이푸드·가온푸드·협력사)', '00_공통자료 폴더', '2026-11-20', 'https://drive.google.com/drive/folders/1iwgjBQot1aPJ09CS2dasm-i1oXSuTvIx'),
  ('D30', 'B02', '자료', 'QA 정보요청 회신 내용 (유통사·제조원)', '구글 문서', '2026-12-10', 'https://docs.google.com/document/d/1T13RgW-gpxj5wZZalCUOY58MYJovHptk48a_ntlaGl4/edit'),
  ('D31', 'B02', '자료', '제조사 QA 서류 (아이케이푸드·가온푸드·협력사)', '00_공통자료 폴더', '2026-11-20', 'https://drive.google.com/drive/folders/1iwgjBQot1aPJ09CS2dasm-i1oXSuTvIx'),
  ('D32', 'B02', '자료', '프로젝트 현황', '구글 문서', '2026-12-11', 'https://docs.google.com/document/d/1YyGF5VgPm41ZNM5vSR_rc6HzvTq7haWcuPxlI2eIeIg/edit'),
  ('D33', 'B11', '자료', '프로젝트 현황', '구글 문서', '2026-12-11', 'https://docs.google.com/document/d/1d6aXrSh1hUqwuZ-Lfm9gzfVCiwBbFR39UQlbnEb8uMs/edit'),
  ('D34', 'B12', '자료', '프로젝트 현황', '구글 문서', '2026-12-11', 'https://docs.google.com/document/d/1eisvfQCJ6WONbGPdlR6Wl9Gv2yMcjPmXKorbebaD5RQ/edit'),
  ('D35', 'R01', '자료', '홈앤쇼핑 뷰티 런칭 최종본 폴더', '폴더', '2026-12-09', 'https://drive.google.com/drive/folders/1VaNhRqChBRi_V5cpdm17DrYi9TymJFSo'),
  ('D36', 'B01', '자료', 'QA 최종본 — 아이케이푸드 오색꽃떡국떡', '폴더 · 12/08 수신분까지 반영', '2026-12-14', 'https://drive.google.com/drive/folders/1skY2_MahhntjT5LDhSSLLN9Pc4P-5kzC'),
  ('D37', 'B01', '자료', 'QA 최종본 — 가온푸드 더편한 사골농축액', '폴더 · 12/09 zip 미반영', '2026-12-14', 'https://drive.google.com/drive/folders/17A3XFgCkF2hHlLY27RA5trFBWqoPhDd1'),
  ('D38', 'B02', '자료', 'NS QA 제출서류 (오색꽃떡국떡+사골농축액)', '폴더 · NS 구비서류 6항목별 정리, 체크리스트 포함', '2026-12-14', 'https://drive.google.com/drive/folders/1GYXlzzeR4h9jfjYpVA0OXWMULprxKsOg'),
  ('D39', 'B09', '자료', '건강즙 전체정리', 'docx · 내부 검토용', '2026-12-15', 'https://drive.google.com/file/d/1lsbBqgtcvkmQ5grOcn2POfXaC3GCO-KP/view'),
  ('D40', 'B09', '자료', '건강즙 전체정리', 'pptx · 내부 검토용', '2026-12-15', 'https://drive.google.com/file/d/11E26J3umE5baj32BKV3vqEAHeo82Em1Y/view'),
  ('D41', 'B09', '자료', '건강즙 개발가능리스트 (1장)', 'pptx · 대디 수정본 기준', '2026-12-15', 'https://drive.google.com/file/d/1dmoemd3yibjKqiSMM_6W4LrCFuW1cxn0/view'),
  ('D42', 'B13', '기술서', 'NS홈쇼핑 우리쌀가래떡 3종세트 상품기술서 (쑥현미3·현미귀리3·우리쌀2, 품목제조보고 반영)', 'pdf · 02_작업중 · pptx는 용량 초과로 미업로드', '2026-12-18', 'https://drive.google.com/file/d/1x81I6Qt_ttcrzL8EODGm71HaOOOXQyMh/view'),
  ('D43', 'B13', '자료', 'NS홈쇼핑 가래떡 3종 사전제작회의자료 (세팅·시연·응용요리·요청사항·핸드판넬, 5장)', 'pptx·pdf·docx · 02_작업중 · 대디 5장 수정본 기준', '2026-12-18', 'https://drive.google.com/file/d/1_tZNSreScecEMOyAsk4YAuOm5iTYdkvJ/view'),
  ('D44', 'B13', '자료', 'NS홈쇼핑 가래떡 3종 방송준비 체크리스트', 'docx · 02_작업중', '2026-12-18', 'https://drive.google.com/file/d/1mLc9NHcK24R2RfwZC9CL8cZZcpgbQF8s/view'),
  ('D45', 'B02', '자료', 'NS 데이터방송 방송자료 전달용 폴더 (6봉+6팩, 38,900원 기준)', '폴더 · 02_작업중 · NS 요청 항목 0~6번 순서로 정리, 체크리스트·검증결과 포함', '2026-12-21', 'https://drive.google.com/drive/folders/1w9OuKgkuUZpUCluCGNPtX-WOMju3Ugil'),
  ('D46', 'B02', '기술서', 'NS 데이터방송 오색꽃떡국세트 웹기술서(상세페이지) 6봉+6팩 v1', 'jpg · 현대 최종본에서 18팩 → 6팩 6곳 수정', '2026-12-21', 'https://drive.google.com/file/d/1KmxGFoGpTElDxjX5NgPkKjQkqkX-rgST/view'),
  ('D47', 'B02', '자료', 'NS 데이터방송 핸드판넬·네임택 수정 시안 v1', 'png · 1번 구성·가격, 5번 방송 중 +4팩 신규, 숫자택·구성택 변경', '2026-12-21', 'https://drive.google.com/file/d/1DYQ25txdV0EP6VUptzZBUEQuO-Bh1PXe/view'),
  ('D48', 'B02', '자료', 'NS 데이터방송 방송자료 체크리스트·검증결과', 'docx · pptx도 같은 폴더', '2026-12-21', 'https://drive.google.com/file/d/1L_WC3BzvNL3SST4yY7Xf_Jx2JxIiFash/view')
ON CONFLICT (id) DO NOTHING;
