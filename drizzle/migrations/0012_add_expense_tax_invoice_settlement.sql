ALTER TABLE public.expenses
  ADD COLUMN vat_invoice boolean NOT NULL DEFAULT false,
  ADD COLUMN supply_amount integer,
  ADD COLUMN vat_amount integer,
  ADD COLUMN tax_invoice_status text,
  ADD COLUMN tax_invoice_issued_at timestamptz,
  ADD CONSTRAINT expenses_tax_invoice_status_check CHECK (tax_invoice_status IN ('requested', 'issued'));

CREATE OR REPLACE FUNCTION public.guard_expense_tax_invoice_confirmation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  privileged boolean;
BEGIN
  IF auth.uid() IS NULL THEN RETURN NEW; END IF;
  privileged := public.has_role(auth.uid(), 'ceo') OR public.has_role(auth.uid(), 'general_director');
  IF TG_OP = 'INSERT' THEN
    IF NOT privileged AND (NEW.tax_invoice_status = 'issued' OR NEW.tax_invoice_issued_at IS NOT NULL) THEN
      RAISE EXCEPTION '세금계산서 발행 확인은 관리자만 가능합니다.' USING ERRCODE = '42501';
    END IF;
  ELSE
    IF NOT privileged AND (
      (NEW.tax_invoice_status = 'issued' AND NEW.tax_invoice_status IS DISTINCT FROM OLD.tax_invoice_status)
      OR (NEW.tax_invoice_issued_at IS NOT NULL AND NEW.tax_invoice_issued_at IS DISTINCT FROM OLD.tax_invoice_issued_at)
    ) THEN
      RAISE EXCEPTION '세금계산서 발행 확인은 관리자만 가능합니다.' USING ERRCODE = '42501';
    END IF;
  END IF;
  IF NEW.tax_invoice_status = 'issued' AND (TG_OP = 'INSERT' OR OLD.tax_invoice_status IS DISTINCT FROM NEW.tax_invoice_status) THEN
    NEW.tax_invoice_issued_at := now();
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER guard_expense_tax_invoice_confirmation
BEFORE INSERT OR UPDATE ON public.expenses
FOR EACH ROW EXECUTE FUNCTION public.guard_expense_tax_invoice_confirmation();