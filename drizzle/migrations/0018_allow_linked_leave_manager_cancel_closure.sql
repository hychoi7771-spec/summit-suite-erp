DO $$ DECLARE definition text; needle text; replacement text; BEGIN
 SELECT pg_get_functiondef('public.guard_request_author_edit()'::regprocedure) INTO definition;
 needle := 'IF NEW.requester_id IS DISTINCT FROM OLD.requester_id OR NEW.id IS DISTINCT FROM OLD.id THEN RAISE EXCEPTION ''Approval ownership cannot be changed''; END IF;';
 replacement := needle || E'\n    IF (public.has_role(uid,''managing_director'') OR public.has_role(uid,''deputy_gm'')) AND OLD.type=''leave'' AND NEW.status=''rejected'' AND EXISTS (SELECT 1 FROM public.leave_requests WHERE approval_id=OLD.id AND status=''cancelled'') AND (new_doc - ARRAY[''updated_at'',''status'',''rejected_at'',''rejected_reason'']) IS NOT DISTINCT FROM (old_doc - ARRAY[''updated_at'',''status'',''rejected_at'',''rejected_reason'']) THEN RETURN NEW; END IF;';
 IF position(needle in definition)=0 THEN RAISE EXCEPTION 'Unexpected approval guard definition'; END IF;
 EXECUTE replace(definition,needle,replacement);
END $$;