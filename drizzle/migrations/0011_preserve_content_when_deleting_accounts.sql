ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS phone TEXT;

ALTER TABLE public.profiles
  ALTER COLUMN user_id DROP NOT NULL;

ALTER TABLE public.profiles
  DROP CONSTRAINT profiles_user_id_fkey;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_user_id_fkey
  FOREIGN KEY (user_id)
  REFERENCES auth.users(id)
  ON DELETE SET NULL;

CREATE OR REPLACE FUNCTION public.protect_profile_identity()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.user_id IS DISTINCT FROM OLD.user_id
     AND NOT (NEW.user_id IS NULL AND auth.uid() IS NULL) THEN
    RAISE EXCEPTION 'profiles.user_id는 변경할 수 없습니다.' USING ERRCODE = '42501';
  END IF;
  IF NEW.leave_cycle IS DISTINCT FROM OLD.leave_cycle AND auth.uid() IS NOT NULL
     AND NOT (public.has_role(auth.uid(),'ceo') OR public.has_role(auth.uid(),'general_director')) THEN
    RAISE EXCEPTION '연차 기준은 관리자만 변경할 수 있습니다.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$function$;

COMMENT ON COLUMN public.profiles.deleted_at IS 'Set when the login account is deleted; profile remains for historical authorship.';
COMMENT ON COLUMN public.profiles.phone IS 'Employee contact phone number.';