# XPRO BOOST Discord Bot — Beta Test Plan

## Scope and safety

- Test branch: `feat/discord-bot-beta-dec2026`
- Production branch and deployed Supabase function are not changed by this branch.
- Use a separate Discord test application, bot token, public key, and test server.
- Never copy production secrets into Git, chat, screenshots, or test fixtures.
- Do not grant Administrator as a workaround. Grant only the documented permissions and place the bot role above the roles it must manage.

## Test sequence

### 1. Installation and command registration
- [ ] Invite the test application with `bot` and `applications.commands`.
- [ ] Configure the test Supabase Edge Function interaction URL and secrets.
- Set `DISCORD_APPLICATION_ID`, `DISCORD_BOT_TOKEN`, and `DISCORD_PUBLIC_KEY` to the test application's values only.
- Set `DISCORD_GUILD_ID` to the disposable test server ID. If unset, guild-scoped command synchronization is skipped; never set it to the production server for beta testing.
- Set `XPRO_SITE_URL` to the test website URL so buttons do not send testers to production.
- [ ] Verify the signature check rejects invalid signatures and stale timestamps.
- [ ] Run `/help`, then refresh the command picker.
- [ ] Verify `/link` is available only in a private DM with the bot; do not test with a token in a server channel.
- [ ] Verify all 20 expected commands appear exactly once:
  `/help`, `/catalog`, `/menu`, `/preferences`, `/workspace`, `/setup`, `/audit`, `/publish`, `/support`, `/health`, `/organize`, `/admin`, `/stats`, `/vip`, `/unban`, `/announce`, `/search`, `/referral`, `/link`, `/orders`.

### 2. Member experience
- [ ] Link a disposable test Discord account to a test website account using the one-time /link flow.
- [ ] Run /orders in a direct message; verify only the linked account's latest 10 orders appear.
- [ ] Run /orders from a server channel; verify the bot refuses and directs the member to a private DM.
- [ ] Run /orders with an unlinked test account; verify no order data is returned and a safe account-linking link is shown.
- [ ] Verify order output contains only a short order reference, service/package name, status, date, and amount; no customer contact or payment proof.
- [ ] Open the main menu and navigate back from every screen.
- [ ] Open help topics and confirm all buttons respond privately.
- [ ] Browse catalog pages, game cards, service cards, and refresh controls.
- [ ] Verify inactive games/services are not exposed.
- [ ] Open a support ticket; verify it is private to the requester, bot, and support team.
- [ ] Attempt a second open ticket and verify duplicate prevention.
- [ ] Verify ticket close, cancel, reopen, and priority controls enforce ownership/support permissions.
- [ ] Verify preferences and workspace screens show only the current member's roles/channels.

### 3. Server setup and administration
- [ ] Run `/health` before setup and record missing permissions/configuration.
- [ ] Run `/setup` preview; verify it does not modify or delete existing resources.
- [ ] Confirm setup and verify only missing safe resources are created.
- [ ] Run `/audit`; review duplicate candidates and elevated roles.
- [ ] Run `/organize` preview; cancel once, then test confirmation on disposable channels only.
- [ ] Publish the public panel and verify repeated publishing does not create duplicate panels.
- [ ] Test `/admin` and `/stats`.
- [ ] Test role assignment/removal and VIP grant/revoke with disposable test accounts.
- [ ] Test timeout, kick, ban, and unban only with consenting test accounts.
- [ ] Test announcements in the private staff-updates channel.
- [ ] Test administrative search links without exposing private order/customer records in Discord.

### 4. Security and failure handling
- [ ] Verify non-staff users cannot open admin screens or invoke privileged actions.
- [ ] Verify permissions are checked again when each action is executed.
- [ ] Verify bot role hierarchy failures return a safe, actionable message.
- [ ] Verify invalid IDs, stale component IDs, wrong-server channels, and missing configuration fail safely.
- [ ] Verify mentions are disabled on user-supplied announcement content.
- [ ] Verify logs never contain bot tokens, interaction tokens, signatures, or private customer data.

## Current known boundaries

- This Edge Function is an HTTP interactions handler, not a persistent Discord Gateway client.
- Ordinary message monitoring, personalized join events, voice-state events, and continuous anti-spam require a separate always-on Gateway worker.
- `/referral` currently hands off to Telegram; direct Discord referral details require verified Discord-to-Xpro account linking.
- /orders is a read-only, private-DM view for a linked Discord account. Order creation, payments, wallet operations, and administrative customer-record details remain unavailable in Discord until separately implemented through authenticated backend workflows and tested.

## Release gate

Do not deploy this beta to the production Discord application or merge it to the production branch until:
1. The full test sequence has evidence/results.
2. The test bot uses isolated credentials and a disposable test server.
3. Security checks and role hierarchy tests pass.
4. The product owner approves the beta behavior and remaining boundaries.


## متجر الموقع — تكامل Discord
- زر «المتجر الجديد» في القائمة الرئيسية يفتح `XPRO_SITE_URL/shop`.
- شاشة الكتالوج تحتوي على رابط مباشر للمتجر، وتبقى تفاصيل الخدمة والطلب على الموقع.
- في بيئة الاختبار اضبط `XPRO_SITE_URL` على رابط معاينة الموقع الذي يستخدم مشروع Supabase التجريبي.
- لا تعتبر ظهور الزر دليلاً على توافر المنتجات؛ يجب التحقق من وجود ألعاب وخدمات نشطة في قاعدة بيانات بيئة الاختبار.
