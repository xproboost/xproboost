# XproBOOST — خارطة الطريق

## الطلب الحالي — صفحة الهبوط وتجهيز البوتات

- [ ] تطوير الصفحة الرئيسية اعتمادًا على بيانات الكتالوج والصور المحلية، مع اختبار الهاتف وسطح المكتب.
- [ ] تجهيز مسارات Telegram وDiscord للأوامر والردود والإشعارات دون تغيير قاعدة البيانات.
- [ ] إضافة حالة إعداد واضحة في لوحة الإدارة دون عرض قيم الأسرار.
- [ ] إبقاء أي تعديل خلفي مرحليًا؛ لا نشر ولا تعديل للأسرار أو الـ webhooks الحية.
- [ ] تحديث وثائق التسليم بنتائج الاختبار وحالة GitHub وLinear المتاحة.

## تم إنجازه والتحقق منه

- [x] ربط نطاق `xproboost.vercel.app` بنشر Production الحالي والتحقق من استجابة الموقع.
- [x] إصلاح تسجيل أمر Discord `/catalog` ومعالجة التفاعل المطابقة له.
- [x] نشر Discord Edge Function والتحقق من ACTIVE v10.
- [x] إبقاء Telegram Edge Function على ACTIVE v1 دون تغيير أثناء تحديث Discord.
- [x] دمج تنظيم أسماء قنوات ورتب الألعاب باللغتين عبر PR #67.
- [x] اجتياز فحوصات PR #67، بما فيها اختبار تزامن المحفظة المعزول.

## الاختبار الحي المطلوب

- [ ] تشغيل `/catalog` داخل سيرفر Discord والتأكد من عمل الأزرار.
- [ ] تشغيل `/setup` لتطبيق التسميات الثنائية على قنوات ورتب الألعاب الموجودة.
- [ ] مراجعة تقرير setup والتأكد من الحفاظ على الرسائل والصلاحيات وعدم حذف الموارد.
- [ ] مراجعة سجلات Discord وTelegram بعد الاختبار.

## الأولويات التالية

1. مراجعة تجربة الموقع على Android: الصفحة الرئيسية، كتالوج الألعاب، تفاصيل اللعبة، الطلب كضيف، وتسجيل الدخول.
2. تدقيق التنقل في لوحة الإدارة والصفحات حسب الأدوار، مع التحقق من حالات التحميل والخطأ والفراغ.
3. مراجعة RLS وصلاحيات كل استعلام إداري دون تغيير العمليات المالية.
4. اختبار مسارات العميل والمعزز والمسوق والموظف بحسابات تجريبية.
5. تحسين الأداء وإمكانية الوصول، ثم إصلاح العيوب المؤكدة في Pull Requests منفصلة.
6. إعداد مراقبة وتنبيهات وسجل إصدار قابل للمراجعة ضمن الحصص المجانية المتاحة.

## ضوابط ثابتة

- لا حذف لقنوات أو رتب أو بيانات مجهولة.
- لا تغييرات على المحافظ أو ledger أو الطلبات أو المدفوعات أو السحوبات دون مراجعة واختبارات مالية مستقلة.
- لا أسرار في المحادثات أو ملفات الواجهة أو Git.
- لا نشر إنتاجي عند فشل الاختبارات أو تجاوز الحصص المجانية.


## Discord bot — restored moderator controls (2026-12-12)

- [x] Verify the production Discord HTTP Interactions handler and existing command/button architecture.
- [x] Add moderator /admin and live /stats command routes.
- [x] Add permission-gated /vip, /unban, and /announce commands with safety checks; announcements go to the private staff-updates channel.
- [x] Preserve an existing Discord system channel; otherwise configure the provisioned welcome channel for native join notifications.
- [x] Publish a persistent branded welcome panel once per server setup without creating duplicates.
- [x] Add Discord contract tests and document Gateway/account-linking boundaries.
- [ ] Pass CI on feat/discord-command-restoration-20261212.
- [ ] Validate commands on a staging Discord application/server before production release.
- [x] Add /search handoff to authenticated admin orders/customers search with a prefilled query.
- [x] Add Telegram /referral and Discord /referral handoff to the existing personal referral record.
- [ ] Implement secure Discord-to-Xpro account linking before displaying referral codes directly inside Discord.
- [ ] Build a persistent Gateway worker for branded member-join messages and other real-time events.


## Production bot release — 2026-12-12

- [x] Deploy Discord Edge Function version 15 to Supabase (ACTIVE).
- [x] Deploy Telegram Edge Function version 3 to Supabase (ACTIVE).
- [x] Preserve existing JWT verification settings; no secrets, webhook URLs, or database migrations changed.
- [x] Observe successful Discord HTTP 200 responses after deployment with no error-like function log entries in the inspected window.
- [ ] Complete real Discord command verification with role-appropriate test accounts.
- [ ] Complete a real Telegram /referral message test.
- [ ] Deploy the merged admin-search UI after Vercel daily build quota recovers.
- [ ] Build a persistent Gateway worker for personalized join messages if required.
- [ ] Add secure Discord account linking before displaying personal referral codes directly in Discord.
