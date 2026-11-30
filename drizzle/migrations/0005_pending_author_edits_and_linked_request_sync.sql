CREATE OR REPLACE FUNCTION public.guard_request_author_edit()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  uid uuid := auth.uid();
  old_doc jsonb := to_jsonb(OLD);
  new_doc jsonb := to_jsonb(NEW);
  owner_id uuid;
  privileged boolean;
  linked public.approvals%ROWTYPE;
  content_changed boolean;
BEGIN
  IF uid IS NULL THEN RETURN NEW; END IF;
  privileged := public.has_role(uid,'ceo') OR public.has_role(uid,'general_director');
  IF TG_TABLE_NAME = 'expenses' THEN
    IF NEW.submitted_by IS DISTINCT FROM OLD.submitted_by THEN RAISE EXCEPTION 'Expense ownership cannot be changed'; END IF;
    IF privileged THEN RETURN NEW; END IF;
    IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id=OLD.submitted_by AND user_id=uid) THEN RAISE EXCEPTION 'Only the author may edit this request'; END IF;
    IF NEW.status IS DISTINCT FROM OLD.status THEN RAISE EXCEPTION 'Only approval administrators may change expense status'; END IF;
    content_changed := (new_doc - ARRAY['updated_at','is_confidential','allowed_viewer_ids']) IS DISTINCT FROM (old_doc - ARRAY['updated_at','is_confidential','allowed_viewer_ids']);
    IF content_changed AND OLD.status <> 'Pending' THEN RAISE EXCEPTION 'Only pending expenses may be edited by their author'; END IF;
    IF NEW.id IS DISTINCT FROM OLD.id OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN RAISE EXCEPTION 'Request identity cannot be changed'; END IF;
    RETURN NEW;
  ELSIF TG_TABLE_NAME = 'approvals' THEN
    IF NEW.requester_id IS DISTINCT FROM OLD.requester_id OR NEW.id IS DISTINCT FROM OLD.id THEN RAISE EXCEPTION 'Approval ownership cannot be changed'; END IF;
    IF privileged THEN RETURN NEW; END IF;
    IF EXISTS(SELECT 1 FROM public.profiles WHERE id=OLD.requester_id AND user_id=uid) THEN
      IF OLD.status <> 'pending' THEN RAISE EXCEPTION 'Only pending approvals may be edited by their author'; END IF;
      IF NEW.status NOT IN ('pending','rejected') OR NEW.current_approver_id IS DISTINCT FROM OLD.current_approver_id OR NEW.approved_at IS DISTINCT FROM OLD.approved_at OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN RAISE EXCEPTION 'Authors cannot approve requests or change the approval workflow'; END IF;
      IF NEW.type IS DISTINCT FROM OLD.type AND (EXISTS(SELECT 1 FROM public.leave_requests WHERE approval_id=OLD.id) OR EXISTS(SELECT 1 FROM public.business_trips WHERE approval_id=OLD.id)) THEN RAISE EXCEPTION 'Linked request type cannot be changed'; END IF;
    ELSE
      content_changed := (new_doc - ARRAY['updated_at','status','current_approver_id','approved_at','rejected_at','rejected_reason']) IS DISTINCT FROM (old_doc - ARRAY['updated_at','status','current_approver_id','approved_at','rejected_at','rejected_reason']);
      IF content_changed THEN RAISE EXCEPTION 'Only the pending author may edit approval contents'; END IF;
    END IF;
    RETURN NEW;
  END IF;
  owner_id := OLD.user_id;
  IF NEW.user_id IS DISTINCT FROM OLD.user_id OR NEW.approval_id IS DISTINCT FROM OLD.approval_id OR NEW.id IS DISTINCT FROM OLD.id THEN RAISE EXCEPTION 'Request ownership and approval linkage cannot be changed'; END IF;
  IF TG_TABLE_NAME = 'leave_requests' THEN
    privileged := privileged OR public.has_role(uid,'managing_director') OR public.has_role(uid,'deputy_gm');
  END IF;
  IF privileged THEN RETURN NEW; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id=owner_id AND user_id=uid) THEN RAISE EXCEPTION 'Only the author may edit this request'; END IF;
  IF OLD.status::text <> 'pending' THEN RAISE EXCEPTION 'Only pending requests may be edited by their author'; END IF;
  IF TG_TABLE_NAME = 'business_trips' AND NEW.status::text <> 'pending' THEN RAISE EXCEPTION 'Authors cannot approve trips'; END IF;
  IF TG_TABLE_NAME = 'leave_requests' AND NEW.status::text NOT IN ('pending','cancelled','rejected') THEN RAISE EXCEPTION 'Authors cannot approve leave'; END IF;
  IF NEW.approved_by IS DISTINCT FROM OLD.approved_by OR NEW.approved_at IS DISTINCT FROM OLD.approved_at OR NEW.calendar_event_id IS DISTINCT FROM OLD.calendar_event_id OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN RAISE EXCEPTION 'Authors cannot change approval metadata'; END IF;
  IF OLD.approval_id IS NOT NULL THEN
    SELECT * INTO linked FROM public.approvals WHERE id=OLD.approval_id FOR UPDATE;
    IF linked.id IS NULL OR linked.status <> 'pending' THEN RAISE EXCEPTION 'The linked approval is no longer pending'; END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER a_guard_expense_author_edit BEFORE UPDATE ON public.expenses FOR EACH ROW EXECUTE FUNCTION public.guard_request_author_edit();
CREATE TRIGGER a_guard_approval_author_edit BEFORE UPDATE ON public.approvals FOR EACH ROW EXECUTE FUNCTION public.guard_request_author_edit();
CREATE TRIGGER a_guard_leave_author_edit BEFORE UPDATE ON public.leave_requests FOR EACH ROW EXECUTE FUNCTION public.guard_request_author_edit();
CREATE TRIGGER a_guard_trip_author_edit BEFORE UPDATE ON public.business_trips FOR EACH ROW EXECUTE FUNCTION public.guard_request_author_edit();

CREATE OR REPLACE FUNCTION public.sync_edited_request_to_approval()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE label text; summary text; body text; days integer;
BEGIN
  IF NEW.approval_id IS NULL THEN RETURN NEW; END IF;
  IF TG_TABLE_NAME = 'leave_requests' THEN
    IF (NEW.leave_type,NEW.start_date,NEW.end_date,NEW.days,NEW.reason,NEW.half_day_period) IS NOT DISTINCT FROM (OLD.leave_type,OLD.start_date,OLD.end_date,OLD.days,OLD.reason,OLD.half_day_period) THEN RETURN NEW; END IF;
    label := CASE WHEN NEW.leave_type='half_day' AND NEW.half_day_period='am' THEN '오전반차' WHEN NEW.leave_type='half_day' AND NEW.half_day_period='pm' THEN '오후반차' ELSE public.leave_type_label(NEW.leave_type) END;
    summary := '[' || label || '] ' || NEW.start_date || CASE WHEN NEW.start_date<>NEW.end_date THEN ' ~ ' || NEW.end_date ELSE '' END || ' (' || NEW.days || '일)';
    body := COALESCE(NEW.reason,'');
  ELSE
    IF (NEW.destination,NEW.purpose,NEW.start_date,NEW.end_date,NEW.start_time,NEW.end_time,NEW.transport,NEW.companions,NEW.accommodation,NEW.estimated_cost,NEW.note) IS NOT DISTINCT FROM (OLD.destination,OLD.purpose,OLD.start_date,OLD.end_date,OLD.start_time,OLD.end_time,OLD.transport,OLD.companions,OLD.accommodation,OLD.estimated_cost,OLD.note) THEN RETURN NEW; END IF;
    days := NEW.end_date-NEW.start_date+1;
    summary := '[출장] ' || NEW.destination || ' / ' || NEW.start_date || CASE WHEN NEW.start_date<>NEW.end_date THEN ' ~ ' || NEW.end_date ELSE '' END || ' (' || days || '일)';
    body := concat_ws(E'\n','출장지: ' || NEW.destination,'기간: ' || NEW.start_date || ' ~ ' || NEW.end_date || ' (' || days || '일)',CASE WHEN NEW.start_time IS NOT NULL OR NEW.end_time IS NOT NULL THEN '시간: ' || COALESCE(NEW.start_time::text,'-') || ' ~ ' || COALESCE(NEW.end_time::text,'-') END,'이동수단: ' || COALESCE(NEW.transport,'-'),'숙박: ' || CASE WHEN NEW.accommodation THEN '있음' ELSE '없음' END,CASE WHEN NEW.companions IS NOT NULL THEN '동행자: ' || NEW.companions END,CASE WHEN NEW.estimated_cost IS NOT NULL THEN '예상 경비: ' || NEW.estimated_cost || '원' END,CASE WHEN NEW.purpose IS NOT NULL THEN E'\n[출장 목적]\n' || NEW.purpose END,CASE WHEN NEW.note IS NOT NULL THEN E'\n[비고]\n' || NEW.note END);
  END IF;
  UPDATE public.approvals SET title=summary,content=body WHERE id=NEW.approval_id;
  RETURN NEW;
END $$;
CREATE TRIGGER sync_edited_leave_to_approval AFTER UPDATE ON public.leave_requests FOR EACH ROW EXECUTE FUNCTION public.sync_edited_request_to_approval();
CREATE TRIGGER sync_edited_trip_to_approval AFTER UPDATE ON public.business_trips FOR EACH ROW EXECUTE FUNCTION public.sync_edited_request_to_approval();