DROP POLICY IF EXISTS "Company holidays viewable by authenticated" ON public.company_holidays;

CREATE POLICY "Company holidays viewable by approved staff"
ON public.company_holidays
FOR SELECT
TO authenticated
USING (public.is_approved_staff());

DROP POLICY IF EXISTS "Design review files viewable by all" ON storage.objects;
DROP POLICY IF EXISTS "Survey images readable by everyone" ON storage.objects;
DROP POLICY IF EXISTS "Users can view meeting audio files" ON storage.objects;