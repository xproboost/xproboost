# XproBOOST — تكاملات البوتات

هذه الوثيقة تميّز بين ملفات الإنتاج والنسخ المرجعية المرحلية. لا تفترض أن الملف الموجود في مجلد staged هو نفسه المنشور.

## حالة الإنتاج المعروفة — 9 ديسمبر 2026

- Discord Edge Function: `discord-bot` — ACTIVE v10.
- Telegram Edge Function: `telegram-bot` — ACTIVE v1.
- Discord source of truth: `supabase/functions/discord-bot/index.ts`.
- Telegram production source يجب جلبه من Supabase أو من commit موثوق قبل استبداله بالنسخة المرحلية.

## Telegram

- Endpoint: `https://dmwvdyhmcgxzgcxhseur.supabase.co/functions/v1/telegram-bot`.
- الأسرار المطلوبة محفوظة في Supabase Secrets، ولا ترسل قيمها في المحادثات أو Git.
- تحقق من `TELEGRAM_BOT_TOKEN` و`TELEGRAM_WEBHOOK_SECRET` داخل لوحة Supabase دون كشف القيم.
- بعض إجراءات السحب والموافقة/الرفض متوقفة احترازيًا لحماية الأرصدة. لا تُفعّلها قبل مراجعة ledger وعمليات الحجز الذرية واختبارات السباق.
- لا تفعّل جمع وثائق KYC قبل مراجعة التخزين والاحتفاظ والوصول وإشعار الخصوصية.

## Discord

- Endpoint: `https://dmwvdyhmcgxzgcxhseur.supabase.co/functions/v1/discord-bot`.
- المصدر: `supabase/functions/discord-bot/index.ts`.
- الأسرار: `DISCORD_PUBLIC_KEY` و`DISCORD_APPLICATION_ID` و`DISCORD_BOT_TOKEN` داخل Supabase Secrets.
- `verify_jwt=false` مقصود لأن الوظيفة تتحقق من توقيع Discord Ed25519 داخل المعالج؛ لا تغيّره دون مراجعة تدفق التحقق.
- أوامر Slash المعروفة: `/help`, `/catalog`, `/menu`, `/preferences`, `/workspace`, `/setup`, `/publish`.

### تنظيم السيرفر

- أسماء عامة ثنائية اللغة للقنوات والرتب.
- أسماء ثنائية اللغة لقنوات ورتب الألعاب وفئة الألعاب عبر PR #67.
- `/setup` ينشئ الموارد الناقصة ويعيد تسمية الموارد المعروفة في مكانها عندما لا يوجد تعارض.
- لا تحذف القنوات أو الرتب أو تنقلها تلقائيًا؛ يجب الحفاظ على الرسائل والصلاحيات والاعتماديات.
- إذا وجد اسم مستهدف مسبقًا، يحتفظ النظام بالمورد القديم ولا يحذف أيًا منهما؛ راجع التعارض يدويًا.

### حدود تقنية مهمة

هذا تكامل HTTP Interactions وليس Discord Gateway/WebSocket دائمًا. يدعم أوامر Slash والأزرار والقوائم وعمليات REST. لا يستقبل الرسائل العادية أو أحداث member-join أو voice-state ولا يقدم مراقبة مستمرة أو anti-spam لحظيًا.

### اختبار ما بعد النشر

1. نفّذ `/catalog` وتأكد من ظهور قائمة الألعاب والخدمات.
2. نفّذ `/setup` مرة واحدة، ثم راجع تقرير الإنشاء وإعادة التسمية.
3. تحقق من أن القنوات والرتب القديمة ومحتواها لم تُحذف.
4. إذا فشل Onboarding، احتفظ بنص الخطأ التفصيلي وافحص سجلات الإصدار النشط قبل تغيير الصلاحيات.
5. لا ترسل أي Tokens أو أسرار أثناء طلب الدعم.

## متطلبات الأمان

- لا تمنح Administrator للبوت كحل افتراضي.
- رتبة البوت يجب أن تكون أعلى من الرتب التي يديرها.
- استخدم أقل الصلاحيات اللازمة للوظائف المفعلة.
- لا تسجل Tokens أو interaction tokens أو signatures أو بيانات حساسة.
- لا تقرأ أو تعدّل المحافظ أو الطلبات أو المدفوعات أو KYC ضمن مهام تنظيم Discord.


## مرشح Discord المرحلي — 12 ديسمبر 2026
- تم تحديث `integrations/staged-functions/discord-bot/index.ts` ليطابق مصدر Discord الحالي من `supabase/functions/discord-bot/index.ts` مع إضافة رابط المتجر الجديد في القائمة الرئيسية والكتالوج.
- تم نسخ اعتماد `resource-identity.ts` إلى مجلد المرحلة حتى ينجح فحص Deno دون الاعتماد على مسار إنتاج.
- هذا مرشح مرحلي فقط؛ لا يتم نشره أو مزامنة أوامره إلى التطبيق الحي قبل اجتياز CI واختبار Discord على سيرفر منفصل.
- رابط المتجر يُبنى من `XPRO_SITE_URL`، ولا يحتوي على عنوان معاينة ثابت.
