CREATE OR REPLACE FUNCTION public.can_cast_survey_vote(_survey_id uuid, _option_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.surveys AS s
    JOIN public.survey_options AS o ON o.survey_id = s.id
    WHERE s.id = _survey_id
      AND o.id = _option_id
      AND s.is_active = true
      AND (s.expires_at IS NULL OR s.expires_at > now())
  );
$$;

REVOKE ALL ON FUNCTION public.can_cast_survey_vote(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_cast_survey_vote(uuid, uuid) TO anon, authenticated;

DROP POLICY IF EXISTS "Votes insertable by anon" ON public.survey_votes;
CREATE POLICY "Votes insertable by anon"
ON public.survey_votes FOR INSERT TO anon
WITH CHECK (
  public.can_cast_survey_vote(survey_id, option_id)
  AND voter_token ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
);

DROP POLICY IF EXISTS "Votes insertable by authenticated" ON public.survey_votes;
CREATE POLICY "Votes insertable by authenticated"
ON public.survey_votes FOR INSERT TO authenticated
WITH CHECK (
  public.can_cast_survey_vote(survey_id, option_id)
  AND voter_token = 'auth:' || auth.uid()::text
);

DROP POLICY IF EXISTS "Votes viewable by authenticated" ON public.survey_votes;
CREATE POLICY "Votes viewable by authenticated"
ON public.survey_votes FOR SELECT TO authenticated
USING (
  voter_token = 'auth:' || auth.uid()::text
  OR public.is_approved_staff()
);

DROP POLICY IF EXISTS "Surveys viewable by authenticated" ON public.surveys;
CREATE POLICY "Surveys viewable by authenticated"
ON public.surveys FOR SELECT TO authenticated
USING (public.is_approved_staff());

DROP POLICY IF EXISTS "Reactions viewable by authenticated" ON public.daily_report_reactions;
CREATE POLICY "Reactions viewable by authenticated"
ON public.daily_report_reactions FOR SELECT TO authenticated
USING (public.is_approved_staff());

DROP POLICY IF EXISTS "channels viewable by authenticated" ON public.sales_channels;
CREATE POLICY "channels viewable by authenticated"
ON public.sales_channels FOR SELECT TO authenticated
USING (public.is_approved_staff());

DROP POLICY IF EXISTS "promotions viewable by authenticated" ON public.promotions;
CREATE POLICY "promotions viewable by authenticated"
ON public.promotions FOR SELECT TO authenticated
USING (public.is_approved_staff());

DROP POLICY IF EXISTS "Calendar events viewable by authenticated" ON public.calendar_events;
CREATE POLICY "Calendar events viewable by authenticated"
ON public.calendar_events FOR SELECT TO authenticated
USING (public.is_approved_staff());