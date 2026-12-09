-- Disposable local-only fixture for concurrent withdrawal test.
CREATE TABLE public.wallet_concurrency_test_results (
  client_id text PRIMARY KEY,
  request_id uuid NOT NULL UNIQUE,
  outcome text NOT NULL CHECK (outcome IN ('accepted', 'insufficient_balance'))
);
GRANT INSERT ON public.wallet_concurrency_test_results TO authenticated;

INSERT INTO auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
VALUES ('30000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated',
        'wallet-concurrency@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now());

INSERT INTO public.user_roles (user_id, role)
VALUES ('30000000-0000-4000-8000-000000000001', 'booster'::public.app_role);

INSERT INTO public.bot_users (telegram_id, username, first_name, user_type, linked_auth_user_id)
VALUES (910000099, 'wallet_concurrency_test', 'Concurrency Test', 'booster',
        '30000000-0000-4000-8000-000000000001');

INSERT INTO public.wallets (bot_user_id, balance, total_earned, total_withdrawn, pending_withdrawal)
SELECT id, 100, 100, 0, 0
FROM public.bot_users
WHERE linked_auth_user_id = '30000000-0000-4000-8000-000000000001';
