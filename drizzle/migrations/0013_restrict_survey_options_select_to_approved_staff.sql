DROP POLICY IF EXISTS "Options viewable by authenticated" ON public.survey_options;

CREATE POLICY "Options viewable by approved staff"
ON public.survey_options
FOR SELECT
TO authenticated
USING (public.is_approved_staff());