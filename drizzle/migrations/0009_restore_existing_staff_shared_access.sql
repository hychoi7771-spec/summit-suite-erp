INSERT INTO public.approved_staff (profile_id)
SELECT p.id
FROM public.profiles p
ON CONFLICT (profile_id) DO NOTHING;