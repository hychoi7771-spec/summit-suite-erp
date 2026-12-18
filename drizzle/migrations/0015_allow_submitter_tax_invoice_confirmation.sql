CREATE OR REPLACE FUNCTION public.guard_expense_tax_invoice_confirmation()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  allowed boolean;
BEGIN
  IF auth.uid() IS NULL THEN RETURN NEW; END IF;
  allowed := public.has_role(auth.uid(), 'ceo') OR public.has_role(auth.uid(), 'general_director')
    OR EXISTS (SELECT 1 FROM public.profiles WHERE id = NEW.submitted_by AND user_id = auth.uid());
  IF TG_OP = 'INSERT' THEN
    IF NOT allowed AND (NEW.tax_invoice_status = 'issued' OR NEW.tax_invoice_issued_at IS NOT NULL) THEN
      RAISE EXCEPTION '세금계산서 발행 확인은 작성자 또는 관리자만 가능합니다.' USING ERRCODE = '42501';
    END IF;
  ELSE
    IF NOT allowed AND (
      (NEW.tax_invoice_status = 'issued' AND NEW.tax_invoice_status IS DISTINCT FROM OLD.tax_invoice_status)
      OR (NEW.tax_invoice_issued_at IS NOT NULL AND NEW.tax_invoice_issued_at IS DISTINCT FROM OLD.tax_invoice_issued_at)
    ) THEN
      RAISE EXCEPTION '세금계산서 발행 확인은 작성자 또는 관리자만 가능합니다.' USING ERRCODE = '42501';
    END IF;
  END IF;
  IF NEW.tax_invoice_status = 'issued' AND (TG_OP = 'INSERT' OR OLD.tax_invoice_status IS DISTINCT FROM NEW.tax_invoice_status) THEN
    NEW.tax_invoice_issued_at := now();
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.guard_request_author_edit()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
    -- The author may confirm tax invoice issuance at any status; other content stays locked once no longer pending.
    content_changed := (new_doc - ARRAY['updated_at','is_confidential','allowed_viewer_ids','tax_invoice_status','tax_invoice_issued_at']) IS DISTINCT FROM (old_doc - ARRAY['updated_at','is_confidential','allowed_viewer_ids','tax_invoice_status','tax_invoice_issued_at']);
    IF content_changed AND OLD.status <> 'Pending' THEN RAISE EXCEPTION 'Only pending expenses may be edited by their author'; END IF;
    IF OLD.status <> 'Pending' AND (NEW.tax_invoice_status IS DISTINCT FROM OLD.tax_invoice_status OR NEW.tax_invoice_issued_at IS DISTINCT FROM OLD.tax_invoice_issued_at)
       AND NOT (OLD.vat_invoice AND OLD.tax_invoice_status = 'requested' AND NEW.tax_invoice_status = 'issued') THEN
      RAISE EXCEPTION 'Only pending expenses may be edited by their author';
    END IF;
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
END $function$;