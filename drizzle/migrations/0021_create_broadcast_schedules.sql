-- 홈쇼핑 방송 일정
CREATE TABLE public.broadcast_schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id text NOT NULL REFERENCES public.broadcast_projects(id) ON UPDATE CASCADE ON DELETE CASCADE,
  title text NOT NULL CHECK (btrim(title) <> ''),
  kind text NOT NULL DEFAULT '기타' CHECK (kind IN ('QA','자료준비','심의','녹화','방송','기타')),
  start_date date,
  end_date date,
  start_time time,
  assignee_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT '예정' CHECK (status IN ('예정','완료')),
  date_status text NOT NULL DEFAULT '확정' CHECK (date_status IN ('확정','확인 필요')),
  note text,
  auto_generated boolean NOT NULL DEFAULT false,
  recording_offset_days integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT broadcast_schedules_dates_check CHECK (
    (end_date IS NULL OR (start_date IS NOT NULL AND end_date >= start_date))
    AND (start_time IS NULL OR start_date IS NOT NULL)
  )
);
COMMENT ON COLUMN public.broadcast_schedules.auto_generated IS '준비 일정 채우기로 만든 일정 여부';
COMMENT ON COLUMN public.broadcast_schedules.recording_offset_days IS '녹화일 기준 일수 (예: -5 = 녹화 D-5, 0 = 녹화일). 기준이 없으면 NULL';
COMMENT ON COLUMN public.broadcast_schedules.note IS '전 직원이 보는 메모. 수수료·매입가 등 조건 정보는 적지 않는다.';

CREATE INDEX broadcast_schedules_project_id_idx ON public.broadcast_schedules (project_id);
CREATE INDEX broadcast_schedules_start_date_idx ON public.broadcast_schedules (start_date);
CREATE INDEX broadcast_schedules_assignee_id_idx ON public.broadcast_schedules (assignee_id);
-- 자동 생성 일정은 방송 건마다 같은 이름으로 한 번만 만든다
CREATE UNIQUE INDEX broadcast_schedules_auto_unique_idx ON public.broadcast_schedules (project_id, title) WHERE auto_generated;

REVOKE ALL ON public.broadcast_schedules FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.broadcast_schedules TO authenticated;
GRANT ALL ON public.broadcast_schedules TO service_role;

ALTER TABLE public.broadcast_schedules ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff can view broadcast schedules" ON public.broadcast_schedules
  FOR SELECT TO authenticated USING (public.is_approved_staff() OR public.is_broadcast_admin());
CREATE POLICY "Admins can insert broadcast schedules" ON public.broadcast_schedules
  FOR INSERT TO authenticated WITH CHECK (public.is_broadcast_admin());
CREATE POLICY "Admins can update broadcast schedules" ON public.broadcast_schedules
  FOR UPDATE TO authenticated USING (public.is_broadcast_admin()) WITH CHECK (public.is_broadcast_admin());
CREATE POLICY "Admins can delete broadcast schedules" ON public.broadcast_schedules
  FOR DELETE TO authenticated USING (public.is_broadcast_admin());

CREATE TRIGGER update_broadcast_schedules_updated_at BEFORE UPDATE ON public.broadcast_schedules
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 초기 일정 3건
INSERT INTO public.broadcast_schedules (project_id, title, kind, start_date, start_time, date_status, note) VALUES
  ('B13', '녹화', '녹화', '2026-12-24', '13:30', '확정', NULL),
  ('B13', '영상·판넬 심의 완료', '심의', '2026-12-22', NULL, '확정', '녹화 D-2 규칙'),
  ('B02', 'QA 서류 제출기한', 'QA', '2026-12-21', NULL, '확인 필요', NULL);