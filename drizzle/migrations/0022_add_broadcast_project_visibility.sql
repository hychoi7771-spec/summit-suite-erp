-- 홈쇼핑 방송 품목 공개/숨김
ALTER TABLE public.broadcast_projects ADD COLUMN is_visible boolean NOT NULL DEFAULT true;
COMMENT ON COLUMN public.broadcast_projects.is_visible IS '전체 공개 여부. false이면 관리자(대표·이사)만 조회하며 연결된 일정·자료도 함께 가려진다.';
CREATE INDEX broadcast_projects_is_visible_idx ON public.broadcast_projects (is_visible);

-- 열 단위 조회 권한: 새 열은 조회 가능, conditions는 계속 제외
GRANT SELECT (is_visible) ON public.broadcast_projects TO authenticated;

-- 방송 건: 숨김 건은 관리자만
DROP POLICY "Staff can view broadcast projects" ON public.broadcast_projects;
CREATE POLICY "Staff can view visible broadcast projects" ON public.broadcast_projects
  FOR SELECT TO authenticated
  USING (public.is_broadcast_admin() OR (public.is_approved_staff() AND is_visible));

-- 연결 데이터 정책에서 쓰는 공개 여부 확인 (없는 건과 숨긴 건을 구분하지 않는다)
CREATE OR REPLACE FUNCTION public.broadcast_project_is_visible(_project_id text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE((SELECT p.is_visible FROM public.broadcast_projects p WHERE p.id = _project_id), false);
$$;
REVOKE ALL ON FUNCTION public.broadcast_project_is_visible(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.broadcast_project_is_visible(text) TO authenticated, service_role;

-- 일정: 숨긴 방송 건의 일정은 관리자만
DROP POLICY "Staff can view broadcast schedules" ON public.broadcast_schedules;
CREATE POLICY "Staff can view schedules of visible broadcasts" ON public.broadcast_schedules
  FOR SELECT TO authenticated
  USING (public.is_broadcast_admin()
    OR (public.is_approved_staff() AND public.broadcast_project_is_visible(project_id)));

-- 자료: 원가 자료 관리자 전용 규칙 유지 + 숨긴 방송 건의 자료는 관리자만
DROP POLICY "Staff can view non-cost broadcast docs" ON public.broadcast_docs;
CREATE POLICY "Staff can view non-cost docs of visible broadcasts" ON public.broadcast_docs
  FOR SELECT TO authenticated
  USING (public.is_broadcast_admin()
    OR (public.is_approved_staff() AND category <> '원가' AND public.broadcast_project_is_visible(project_id)));