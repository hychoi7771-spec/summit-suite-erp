ALTER TABLE public.expenses
  ADD COLUMN account_subject text;

COMMENT ON COLUMN public.expenses.account_subject IS 'Detailed accounting subject suggested from an uploaded voucher and editable by the authorized author or administrator.';