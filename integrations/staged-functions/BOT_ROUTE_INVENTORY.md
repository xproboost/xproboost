# Xpro BOOST — Existing Bot Route Inventory

Generated from the current `main` source on 2026-12-09. This is a compatibility reference, not a promise that every route has been manually exercised in live chat.

## Discord

### Registered slash commands
- `/help`
- `/catalog`
- `/menu`
- `/preferences`
- `/workspace`
- `/setup`
- `/audit`
- `/publish`

### Existing component custom IDs
```text
xpb_admin
xpb_admin_assign_community
xpb_admin_audit
xpb_admin_channel_create
xpb_admin_channels
xpb_admin_lock
xpb_admin_moderation
xpb_admin_overview
xpb_admin_publish
xpb_admin_role_create
xpb_admin_roles
xpb_admin_setup
xpb_admin_staff_channel
xpb_admin_unlock
xpb_catalog
xpb_game_select
xpb_help
xpb_home
xpb_mod_
xpb_mod_ban:
xpb_mod_cancel
xpb_mod_execute:
xpb_mod_kick:
xpb_mod_timeout10:
xpb_mod_user
xpb_preferences
xpb_role_action:
xpb_role_action:assign:
xpb_role_action:remove:
xpb_role_assign_user:
xpb_service_select
xpb_setup_cancel
xpb_setup_confirm
xpb_ticket
xpb_ticket_close
xpb_ticket_close_cancel
xpb_ticket_close_confirm
xpb_workspace
```

### Known behavior
- Public member menu, help, catalog, game/service selection, preferences, workspace, and support-ticket entry.
- Admin menu, overview/audit, setup preview/confirmation, channel and role tools, member selection/moderation, publish, and ticket close confirmation.
- Keep custom IDs stable; new controls must use new IDs and be additive.
- HTTP Interactions only: no normal message, join-event, or voice-state listeners.

## Telegram

### Existing callback namespaces observed in source
```text
adm_assign_
adm_broadcast
adm_order_
adm_order_assign_
adm_order_status_
adm_orders
adm_orders_f_
adm_orders_f_completed
adm_orders_f_in_progress
adm_orders_f_new
adm_orders_f_pending_payment
adm_orders_p_
adm_stats
adm_user_
adm_user_block_
adm_user_msg_
adm_users
adm_users_f_
adm_users_f_booster
adm_users_f_client
adm_users_f_marketer
adm_users_p_
adm_wd_approve_
adm_wd_p_
adm_wd_reject_
adm_withdrawals
auc_bid_
auc_confirm_
auc_custom_
auc_custom_amount
auc_place_
chat_admin_
chat_admin_msg
chat_id
dispute_new
dispute_order_
dispute_reason
kyc_begin
kyc_confirm_email
kyc_confirm_id_photo
kyc_confirm_name
kyc_confirm_selfie
kyc_email
kyc_email_confirm
kyc_games
kyc_games_done
kyc_id_photo
kyc_id_photo_confirm
kyc_name
kyc_name_confirm
kyc_redo_email
kyc_redo_id_photo
kyc_redo_name
kyc_redo_selfie
kyc_review
kyc_selfie
kyc_selfie_confirm
kyc_submit_final
kyc_toggle_game_
kyc_verifications
menu_achievements
menu_auctions
menu_chat
menu_client_wallet
menu_disputes
menu_help
menu_kyc_status
menu_main
menu_marketplace
menu_my_games
menu_my_orders
menu_my_referrals
menu_new_order
menu_referral_earnings
menu_sell_account
menu_services
menu_settings
menu_wallet
mkt_buy_confirm_
mkt_buy_final_
mkt_view_
order_accept_
order_accept_confirm_
order_add_note
order_amount
order_cancel_
order_cancel_confirm_
order_complete_
order_custom_qty
order_deliver_
order_deliver_confirm_
order_detail_
order_enter_coupon
order_id
order_note
order_note_
order_qty
rate_skip_
settings_become_seller
settings_change_type
settings_contact_admin_type
settings_link
settings_set_type_
status_refresh
status_reset_webhook
svc_game
svc_game_
wallet_history_
wallet_withdraw_
```

### Compatibility and sensitive boundaries
- Existing menu, catalog, order, support/chat, wallet, marketplace, auction, dispute, referral, KYC, settings, and admin callback paths are present in the current source.
- Treat all existing callback IDs as reserved. Do not rename, reuse, or reorder prefix matching without regression tests.
- The Telegram function contains order, wallet, withdrawal, payment-proof, KYC, and admin flows. Bot UX enhancements must not alter those handlers or their database writes.
- Conversation updates are restricted to private chats in the current handler. Preserve that privacy guard.

## Source references
- Discord: `supabase/functions/discord-bot/index.ts`
- Telegram: `supabase/functions/telegram-bot/index.ts`
- Discord operator guide: `supabase/functions/discord-bot/README.md`
- Staged expansion roadmap: `integrations/staged-functions/BOT_EXPANSION_PLAN.md`

## Regression checklist before implementing a new route
1. Verify the new ID is not already present.
2. Verify all old slash commands and callback routes remain registered.
3. Verify actor permissions and ownership on every privileged action.
4. Verify malformed, expired, duplicate, and unauthorized interactions fail safely.
5. Verify Arabic and English copy and navigation.
6. Run Deno checks and relevant tests against staged copies only.
