-- Seller listing edits must never be able to assign a buyer or change sale state.
-- Runs only against the isolated local Supabase test database.
BEGIN;
SELECT plan(7);

DO $$
BEGIN
  INSERT INTO auth.users (
    id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  ) VALUES
    ('43000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'market-seller@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
    ('43000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'market-admin@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now());

  INSERT INTO public.user_roles (user_id, role)
  VALUES ('43000000-0000-4000-8000-000000000002', 'admin'::public.app_role)
  ON CONFLICT (user_id, role) DO NOTHING;

  INSERT INTO public.bot_users (id, telegram_id, first_name, user_type, linked_auth_user_id)
  VALUES
    ('43100000-0000-4000-8000-000000000001', 930000001, 'Market Seller', 'seller', '43000000-0000-4000-8000-000000000001'),
    ('43100000-0000-4000-8000-000000000002', 930000002, 'Market Buyer', 'client', NULL);

  INSERT INTO public.games (id, name, is_active)
  VALUES ('43200000-0000-4000-8000-000000000001', 'Marketplace Test Game', true);

  INSERT INTO public.marketplace_accounts (
    id, game_id, seller_bot_user_id, title, description, price, status
  ) VALUES (
    '43300000-0000-4000-8000-000000000001',
    '43200000-0000-4000-8000-000000000001',
    '43100000-0000-4000-8000-000000000001',
    'Seller listing', 'Original description', 100, 'pending_review'
  );
END;
$$;

SELECT ok(
  EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'guard_marketplace_account_seller_updates' AND NOT tgisinternal),
  'marketplace seller-update guard trigger is installed'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '43000000-0000-4000-8000-000000000001', true);
SELECT set_config('request.jwt.claim.role', 'authenticated', true);

SELECT lives_ok(
  $$UPDATE public.marketplace_accounts SET title = 'Updated seller title', price = 125 WHERE id = '43300000-0000-4000-8000-000000000001'$$,
  'seller can edit listing content and price while unsold'
);

SELECT throws_ok(
  $$UPDATE public.marketplace_accounts SET buyer_bot_user_id = '43100000-0000-4000-8000-000000000002' WHERE id = '43300000-0000-4000-8000-000000000001'$$,
  '42501',
  NULL,
  'seller cannot assign a buyer directly'
);

SELECT throws_ok(
  $$UPDATE public.marketplace_accounts SET status = 'sold' WHERE id = '43300000-0000-4000-8000-000000000001'$$,
  '42501',
  NULL,
  'seller cannot mark a listing sold'
);

SELECT throws_ok(
  $$UPDATE public.marketplace_accounts SET is_featured = true WHERE id = '43300000-0000-4000-8000-000000000001'$$,
  '42501',
  NULL,
  'seller cannot grant featured placement'
);

SELECT throws_ok(
  $$UPDATE public.marketplace_accounts SET admin_notes = 'seller forged note' WHERE id = '43300000-0000-4000-8000-000000000001'$$,
  '42501',
  NULL,
  'seller cannot alter internal admin notes'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '43000000-0000-4000-8000-000000000002', true);
SELECT set_config('request.jwt.claim.role', 'authenticated', true);
SELECT lives_ok(
  $$UPDATE public.marketplace_accounts SET status = 'approved' WHERE id = '43300000-0000-4000-8000-000000000001'$$,
  'admin review workflow can update listing status'
);
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
