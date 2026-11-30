ALTER POLICY "Notices viewable by authenticated"
ON public.notices
USING ((SELECT public.is_approved_staff()));