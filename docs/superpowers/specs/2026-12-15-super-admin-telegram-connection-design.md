# Super Admin Telegram Identity Separation — Design

## Context
The production Super Admin website account is currently linked to a bot_users row whose user_type is employee. Reusing that row for the new admin Telegram account would preserve the employee identity and could expose the wrong role-specific bot menu. The employee profile and its history must remain intact.

## Intent
Give the active Super Admin a separate Telegram identity that grants Telegram administration privileges independently of employee, customer, booster, or marketer bot profiles, while preserving Limited Admin Telegram access and scopes.

## Goals
- Create a dedicated admin_telegram_accounts mapping from auth.users.id to one active Telegram ID.
- Keep the existing employee bot_users row, Telegram ID, user_type, assignments, orders, wallet, and history. After the new admin Telegram identity is successfully linked, clear only that employee row's linked_auth_user_id association to the Super Admin website account.
- Ensure the old employee Telegram identity no longer receives central Super Admin bot permissions or admin notifications unless it is explicitly linked in the dedicated admin mapping.
- Allow the Super Admin to create a one-time adm_ challenge, connect a Telegram account, change the linked account, and disconnect it.
- Only active Super Admin can manage this mapping.
- Keep Limited Admin scopes intact; the new admin Telegram identity receives the user's existing central scopes.
- Give a dedicated admin-only Telegram menu when the mapped account starts the bot.
- Preserve legacy admin Telegram access only for accounts that do not have a central admin_access row.

## Non-goals
- Do not delete or convert the employee bot_users row.
- Do not delete or convert the employee row or change its Telegram ID, user_type, assignments, orders, wallet, or history.
- The first successful Super Admin Telegram link must detach employee rows of user_type=employee from the Super Admin's linked_auth_user_id; a separate employee account can be linked later if needed.
- Do not change customer/booster/marketer account-link flows using the existing link_ challenge.
- Do not store Bot Tokens in browser storage, public tables, or source.
- Do not change the active bot token from the website. Bot token rotation remains a Supabase Edge Function secret-management operation by the project owner.

## Architecture
- admin_telegram_accounts: one row per Super Admin website user, with a unique active Telegram ID and an is_active flag.
- admin_telegram_link_challenges: one-time hashed tokens, 10-minute expiry, and consumed_at.
- create_telegram_admin_link_challenge(): authenticated Super Admin only.
- consume_telegram_admin_link_challenge(): service_role only; called by the Telegram webhook for /start adminlink_<token>.
- disconnect_telegram_admin_account(): authenticated Super Admin only; deactivates the mapping and consumes pending challenges.
- Telegram bot authorization resolves Super Admin Telegram IDs through admin_telegram_accounts before consulting central admin_access. A central Super Admin row without a dedicated Telegram mapping is not enough to grant Telegram bot privileges.
- Active Limited Admin accounts retain their existing linked bot_users identity and remain restricted by has_admin_permission; Super Admin manages the scope, not the Limited Admin's bot token.
- sendToAdmins sends Super Admin notifications only to active admin_telegram_accounts mappings, Limited Admin notifications to their existing linked bot_users profiles after scope filtering, and legacy admin notifications only when no central admin_access row exists.

## Security and compatibility
- Verify the website JWT and active Super Admin access on every Edge Function action.
- Keep Edge Function JWT verification enabled and restrict CORS to PUBLIC_APP_URL.
- Keep Bot Token outside the new admin control endpoint.
- Validate bot username and challenge token; build Telegram links with a fixed HTTPS t.me origin.
- During successful admin connect only, detach the old employee row by clearing linked_auth_user_id while preserving the row and all operational data. Admin disconnect must not restore that association.
- Before the first dedicated mapping is created, the current employee-linked Super Admin Telegram identity remains a temporary fallback to prevent lockout during rollout. Once a mapping row exists, the old employee Telegram ID loses central admin permissions permanently, even if the mapping is later deactivated.
- The old employee Telegram ID remains an employee profile and keeps its user_type, assignments, orders, wallet, and history; its incorrect Super Admin website association is cleared after the new admin link succeeds.
- Audit link and unlink events without storing raw challenge tokens.
