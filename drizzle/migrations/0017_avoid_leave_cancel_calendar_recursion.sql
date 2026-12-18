DO $$ DECLARE definition text; BEGIN
 SELECT pg_get_functiondef('public.handle_leave_approval()'::regprocedure) INTO definition;
 IF position('DELETE FROM public.calendar_events WHERE id = OLD.calendar_event_id;' in definition)=0 THEN RAISE EXCEPTION 'Unexpected calendar cancellation definition'; END IF;
 EXECUTE replace(definition,'DELETE FROM public.calendar_events WHERE id = OLD.calendar_event_id;', '-- Calendar deletion occurs after the leave row update.');
 SELECT pg_get_functiondef('public.sync_managed_leave_changes()'::regprocedure) INTO definition;
 EXECUTE replace(definition, 'BEGIN', 'BEGIN
 IF NEW.status IN (''cancelled'',''rejected'') AND OLD.status=''approved'' AND OLD.calendar_event_id IS NOT NULL THEN
 DELETE FROM public.calendar_events WHERE id=OLD.calendar_event_id;
 END IF;');
END $$;