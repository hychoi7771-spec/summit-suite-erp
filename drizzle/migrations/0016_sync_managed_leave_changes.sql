DO $$ DECLARE definition text; BEGIN
 SELECT pg_get_functiondef('public.sync_leave_from_approval()'::regprocedure) INTO definition;
 IF position('AND status <> ''rejected''' in definition)=0 THEN RAISE EXCEPTION 'Unexpected leave synchronization definition'; END IF;
 EXECUTE replace(definition, 'AND status <> ''rejected''', 'AND status NOT IN (''rejected'', ''cancelled'')');
END $$;
CREATE OR REPLACE FUNCTION public.sync_managed_leave_changes() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE label text; person text;
BEGIN
 IF NEW.status='approved' AND OLD.status='approved' AND NEW.calendar_event_id IS NOT NULL AND
 (NEW.leave_type,NEW.start_date,NEW.end_date,NEW.reason,NEW.half_day_period) IS DISTINCT FROM (OLD.leave_type,OLD.start_date,OLD.end_date,OLD.reason,OLD.half_day_period) THEN
 SELECT name_kr INTO person FROM public.profiles WHERE id=NEW.user_id;
 label := CASE WHEN NEW.leave_type='half_day' AND NEW.half_day_period='am' THEN '오전반차' WHEN NEW.leave_type='half_day' AND NEW.half_day_period='pm' THEN '오후반차' ELSE public.leave_type_label(NEW.leave_type) END;
 UPDATE public.calendar_events SET title='[' || label || '] ' || COALESCE(person,'직원'), date=NEW.start_date,
 description=COALESCE(NEW.reason,'') || CASE WHEN NEW.start_date<>NEW.end_date THEN E'\n기간: ' || NEW.start_date || ' ~ ' || NEW.end_date ELSE '' END,
 color=CASE NEW.leave_type WHEN 'annual' THEN 'blue' WHEN 'half_day' THEN 'cyan' WHEN 'monthly' THEN 'teal' WHEN 'summer' THEN 'orange' WHEN 'family_event' THEN 'gray' WHEN 'sick' THEN 'red' ELSE 'slate' END
 WHERE id=NEW.calendar_event_id;
 END IF;
 IF NEW.status='cancelled' AND OLD.status IS DISTINCT FROM NEW.status AND NEW.approval_id IS NOT NULL THEN
 UPDATE public.approvals SET status='rejected', rejected_reason='휴가 신청 취소', rejected_at=now() WHERE id=NEW.approval_id;
 UPDATE public.approval_steps SET status='rejected',acted_at=now(),comment='휴가 신청 취소' WHERE approval_id=NEW.approval_id AND status='pending';
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.sync_managed_leave_changes() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER sync_managed_leave_changes AFTER UPDATE ON public.leave_requests FOR EACH ROW EXECUTE FUNCTION public.sync_managed_leave_changes();