# Project architecture
- Keep quotation payment, condition, and delivery text in nullable columns on `public.quotations`, and invoice conditions on `public.sales_invoices`; this preserves existing records while allowing the document forms to save their fields.
- Preserve the integer invoice payment-terms field; it represents credit days, unlike quotation payment instructions.
- Apply schema changes with the database migration tool and use its regenerated client types; this keeps the live schema and document save payloads aligned.
