CREATE OR REPLACE FUNCTION public.manage_staff_leave(_request_id uuid, _action text, _expected_status text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE req public.leave_requests%ROWTYPE; uid uuid := auth.uid();
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION '로그인이 필요합니다'; END IF;
 IF _action NOT IN ('reject','delete') OR _action IS NULL THEN RAISE EXCEPTION '지원하지 않는 처리입니다'; END IF;
 IF _action='reject' THEN
  IF NOT public.has_role(uid,'ceo') THEN RAISE EXCEPTION '대표만 전체 직원 휴가를 반려할 수 있습니다'; END IF;
 ELSE
  IF NOT (public.has_role(uid,'ceo') OR public.has_role(uid,'general_director') OR public.has_role(uid,'managing_director') OR public.has_role(uid,'deputy_gm')) THEN RAISE EXCEPTION '근태관리자만 삭제할 수 있습니다'; END IF;
 END IF;
 SELECT * INTO req FROM public.leave_requests WHERE id=_request_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION '이미 삭제된 신청입니다'; END IF;
 IF req.status::text IS DISTINCT FROM _expected_status THEN RAISE EXCEPTION '신청 상태가 변경되었습니다. 새로고침 후 다시 처리하세요'; END IF;
 IF _action='reject' THEN
  IF req.status NOT IN ('pending','approved') THEN RAISE EXCEPTION '대기 또는 승인된 신청만 반려할 수 있습니다'; END IF;
  UPDATE public.leave_requests SET status='rejected' WHERE id=req.id;
  IF req.approval_id IS NOT NULL THEN
   UPDATE public.approvals SET status='rejected', rejected_at=now(), rejected_reason='대표 휴가 반려' WHERE id=req.approval_id;
   UPDATE public.approval_steps SET status='rejected',acted_at=now(),comment='대표 휴가 반려' WHERE approval_id=req.approval_id AND status='pending';
  END IF;
 ELSE
  DELETE FROM public.leave_requests WHERE id=req.id;
  IF req.calendar_event_id IS NOT NULL THEN DELETE FROM public.calendar_events WHERE id=req.calendar_event_id; END IF;
  IF req.approval_id IS NOT NULL THEN DELETE FROM public.approvals WHERE id=req.approval_id; END IF;
 END IF;
 PERFORM public.recalc_leave_grant(req.user_id,CURRENT_DATE);
END; $$;
REVOKE ALL ON FUNCTION public.manage_staff_leave(uuid,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.manage_staff_leave(uuid,text,text) TO authenticated;