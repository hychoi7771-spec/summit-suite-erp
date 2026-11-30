ALTER TABLE public.expenses
  ADD COLUMN IF NOT EXISTS receipt_urls text[] NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS bank_name text,
  ADD COLUMN IF NOT EXISTS bank_account_number text,
  ADD COLUMN IF NOT EXISTS bank_account_holder text;

UPDATE public.expenses
SET receipt_urls = ARRAY[receipt_url]
WHERE receipt_url IS NOT NULL
  AND btrim(receipt_url) <> ''
  AND cardinality(receipt_urls) = 0;

COMMENT ON COLUMN public.expenses.receipt_urls IS 'All receipt, quotation and payment-account attachment paths; receipt_url remains the first attachment for legacy compatibility.';
COMMENT ON COLUMN public.expenses.bank_name IS 'Document-only payment bank name; does not affect roles or approval permissions.';
COMMENT ON COLUMN public.expenses.bank_account_number IS 'Document-only payment account number; visibility follows the parent expense.';
COMMENT ON COLUMN public.expenses.bank_account_holder IS 'Document-only payment account holder; visibility follows the parent expense.';

CREATE OR REPLACE FUNCTION public.can_read_expense_receipt(_path text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE _linked boolean; _permitted boolean;
BEGIN
 IF auth.uid() IS NULL THEN RETURN false; END IF;
 SELECT count(*) > 0, bool_and(public.can_read_expense(e.is_confidential,e.submitted_by,e.allowed_viewer_ids)) INTO _linked,_permitted FROM public.expenses e
 WHERE e.receipt_url = _path
    OR split_part(split_part(e.receipt_url, '/receipts/', 2),'?',1) = _path
    OR EXISTS (
      SELECT 1
      FROM unnest(COALESCE(e.receipt_urls, ARRAY[]::text[])) AS attachment(path)
      WHERE attachment.path = _path
         OR split_part(split_part(attachment.path, '/receipts/', 2),'?',1) = _path
    );
 IF _linked THEN RETURN coalesce(_permitted,false); END IF;
 RETURN split_part(_path,'/',1) = auth.uid()::text OR (split_part(_path,'/',1)='expenses' AND split_part(_path,'/',2)=auth.uid()::text) OR split_part(_path,'/',1)='library' OR public.has_role(auth.uid(),'ceo') OR public.has_role(auth.uid(),'general_director') OR public.has_role(auth.uid(),'managing_director');
END;
$function$;