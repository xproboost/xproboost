
-- Payment methods table
CREATE TABLE public.payment_methods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  name_ar text NOT NULL,
  type text NOT NULL DEFAULT 'manual' CHECK (type IN ('manual', 'online')),
  icon text DEFAULT '💳',
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  instructions text,
  instructions_ar text,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.payment_methods ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage payment_methods" ON public.payment_methods
  FOR ALL USING (auth.uid() IS NOT NULL);

CREATE POLICY "Public can view active payment_methods" ON public.payment_methods
  FOR SELECT USING (is_active = true);

-- Add payment_method column to orders
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS payment_method_id uuid REFERENCES public.payment_methods(id);
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS payment_proof_url text;

-- Seed default payment methods
INSERT INTO public.payment_methods (name, name_ar, type, icon, details, instructions_ar, sort_order) VALUES
  ('Vodafone Cash', 'فودافون كاش', 'manual', '📱', '{"phone": "01XXXXXXXXX"}', 'حوّل المبلغ على الرقم أعلاه ثم أرسل إثبات التحويل', 1),
  ('Binance Pay', 'بينانس', 'manual', '🪙', '{"binance_id": "XXXXXXXX"}', 'حوّل المبلغ عبر Binance Pay للـ ID أعلاه ثم أرسل إثبات', 2),
  ('PayPal', 'باي بال', 'online', '💰', '{"email": "pay@example.com"}', 'أرسل المبلغ عبر PayPal للإيميل أعلاه ثم أرسل إثبات', 3),
  ('Visa / Card', 'فيزا / بطاقة', 'online', '💳', '{}', 'ادفع عبر رابط الدفع المباشر', 4),
  ('Bank Transfer', 'حساب بنكي', 'manual', '🏦', '{"bank": "البنك", "account": "XXXX", "iban": "EGXXXX"}', 'حوّل المبلغ للحساب البنكي أعلاه ثم أرسل إثبات', 5);
