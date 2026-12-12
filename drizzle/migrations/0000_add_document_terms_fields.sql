ALTER TABLE public.quotations
  ADD COLUMN IF NOT EXISTS conditions text,
  ADD COLUMN IF NOT EXISTS payment_terms text,
  ADD COLUMN IF NOT EXISTS delivery_terms text,
  ADD COLUMN IF NOT EXISTS delivery_details text;
ALTER TABLE public.sales_invoices
  ADD COLUMN IF NOT EXISTS conditions text;
NOTIFY pgrst, 'reload schema';