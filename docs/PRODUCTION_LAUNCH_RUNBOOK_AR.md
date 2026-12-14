# دليل إطلاق Xpro BOOST — 15 ديسمبر 2026

> هذا الدليل يجهّز إجراءات الإطلاق ولا يعني أن النشر أو تغييرات الإنتاج قد تمت. لا تضع أي مفاتيح أو Tokens أو كلمات مرور في هذا الملف أو في GitHub.

## 1) مرجع الإصدار

- المستودع: `xproboost/xproboost`
- الفرع المرجعي: `main`
- Commit المعتمد للتحضير: `8fa252362fab41708cec062bac3ae43fa4d089ba`
- آخر فحوصات GitHub المسجلة لهذا الـ commit: جميع الفحوصات السبعة مكتملة وناجحة:
  - TypeScript, lint, unit tests, production build
  - npm audit
  - Migrations and pgTAP security tests
  - build (22.x)
  - Analyze JavaScript and TypeScript
  - deno-check
  - Validate project memory and secret hygiene

**قاعدة:** قبل النشر، أعد فحص أحدث SHA على `main`. لا تنشر SHA مختلفًا على أساس نتائج هذا الملف.

## 2) ما لم يثبت بعد

- لا يوجد في هذا الدليل إثبات أن Production Vercel يخدم SHA أعلاه.
- سبق أن رفض Vercel نشرًا بسبب حد النشر اليومي `api-deployments-free-per-day` (HTTP 402). تحقق من زوال الحد من لوحة Vercel قبل إعادة المحاولة؛ لا تكرر محاولات النشر ولا تغيّر الخطة أو الفوترة دون قرار مالك الحساب.
- لا تعتبر Telegram أو Discord جاهزين لمجرد نجاح بناء الكود. يلزم Smoke Test فعلي بعد نشر Edge Functions المعتمدة وتأكيد Webhooks والـ interactions.
- لا تعتبر migrations الموجودة في GitHub مطبقة في Supabase Production. افحص سجل migrations الفعلي أولًا.
- Issue #148 ما زال يتابع مخاطر صلاحيات الإنتاج: سياسات legacy admin، سياسات Storage، migration صلاحيات backend غير مطبقة في الإنتاج، وحماية KYC/evidence.
- PR #146 قديم ومتباعد عن main؛ لا تدمجه كما هو. انقل فقط الوظائف الفريدة بعد مقارنة واختبار مستقل.

## 3) بوابات ما قبل النشر — يجب أن تنجح كلها

### A. GitHub
- [ ] تأكيد أن `main` يشير إلى SHA الإصدار المقصود.
- [ ] جميع Check Runs على SHA نفسه = completed / success.
- [ ] مراجعة قائمة PRs المفتوحة وعدم وجود تغيير غير مراجع داخل الإصدار.
- [ ] الاحتفاظ بفروع العمل والنسخ الاحتياطية؛ لا تحذف فروعًا لمجرد التنظيف.
- [ ] التأكد من عدم وجود أسرار أو ملفات بيئة أو بيانات مستخدمين في التغييرات.

### B. Vercel / الموقع
- [ ] فحص Project الصحيح: `xproboost` ضمن Team الصحيح.
- [ ] التأكد من Git integration والفرع Production Branch وإعدادات Root Directory وBuild Command وOutput Directory.
- [ ] التحقق من متغيرات البيئة المطلوبة في Production من لوحة Vercel فقط، دون نسخ قيمها إلى GitHub أو المحادثات.
- [ ] التحقق من زوال حد النشر السابق قبل Deploy.
- [ ] تنفيذ Deploy واحد للـ SHA المعتمد.
- [ ] انتظار حالة Ready والتحقق من Production Alias: `https://xproboost.vercel.app`.
- [ ] تسجيل Deployment ID وCommit SHA المنشور.
- [ ] تنفيذ Smoke Tests للموقع على الهاتف وسطح المكتب.

### C. Supabase / قاعدة البيانات
- [ ] تأكيد المشروع الصحيح قبل أي أمر: `dmwvdyhmcgxzgcxhseur`.
- [ ] أخذ Backup موثق والتحقق من إمكانية الاستعادة قبل migrations.
- [ ] مراجعة migration diff وترتيب migrations وعدم وجود migrations مكررة أو غير قابلة لإعادة التطبيق.
- [ ] تطبيق migrations أولًا على Staging، ثم تشغيل اختبارات RLS وpgTAP.
- [ ] اختبار Super Admin `xproboosting@gmail.com` وعدم إمكانية إزالة آخر Super Admin.
- [ ] اختبار Limited Admin بصلاحيات محددة، ومحاولة رفض كل صلاحية غير ممنوحة.
- [ ] اختبار رفض الوصول المباشر للبيانات والـ RPC غير المصرح بها.
- [ ] فحص KYC وصور الهوية وإثباتات الدفع وملفات Storage.
- [ ] عدم تطبيق migration الصلاحيات أو تعديل Auth/Storage/Policies على Production قبل مراجعة مستقلة وموافقة إطلاق صريحة.

### D. Telegram
- [ ] التحقق من Edge Function المنشورة والإصدار الفعلي.
- [ ] التحقق من Webhook عبر واجهة Telegram الآمنة دون كشف Token.
- [ ] اختبار /start وربط الحساب والعودة إلى الموقع.
- [ ] اختبار أوامر العميل والمعزز والأدمن.
- [ ] اختبار صلاحيات Super Admin وLimited Admin والرفض عند نقص الصلاحية.
- [ ] اختبار أزرار الطلبات والإشعارات وعدم تكرار تنفيذ callback.
- [ ] التأكد من عدم إرسال بيانات KYC أو أسرار أو معلومات مالية في رسائل غير مصرح بها.

### E. Discord
- [ ] التحقق من Edge Function المنشورة وInteractions Endpoint.
- [ ] اختبار أوامر العميل والأدمن، ومنها /control و/search و/announce حسب الصلاحيات.
- [ ] اختبار ربط هوية Discord بحساب الموقع والتحقق من الحسابات المحظورة.
- [ ] اختبار رفض Limited Admin خارج نطاقه.
- [ ] التأكد من أن الأوامر مسجلة ومفعلة في Discord Developer Portal عند الحاجة.

### F. العمليات المالية والطلبات
- [ ] اختبار إنشاء الطلب وتحديث حالته وتعيين Booster والتسليم والنزاع والإغلاق.
- [ ] اختبار دفتر المحفظة والعمولات والسحب في بيئة Staging فقط.
- [ ] التأكد من أن كل حركة مالية تمر عبر RPC ذرية موثقة، ولا توجد تحديثات مباشرة غير محمية للأرصدة.
- [ ] اختبار التكرار والتزامن وIdempotency ورفض السحب غير المصرح به.
- [ ] لا تستخدم أموالًا حقيقية أو بيانات مستخدمين حقيقية في اختبارات القبول.

## 4) Smoke Test بعد النشر

سجل نتيجة كل اختبار مع الوقت والبيئة والـ SHA، دون بيانات شخصية:

| الاختبار | النتيجة |
|---|---|
| فتح الموقع والصفحات العامة | Pending |
| تسجيل حساب تجريبي | Pending |
| تسجيل دخول Super Admin | Pending |
| صلاحيات Limited Admin | Pending |
| فتح مركز تحكم Telegram وDiscord | Pending |
| Telegram /start وربط الحساب | Pending |
| Discord interactions | Pending |
| إنشاء طلب تجريبي | Pending |
| إشعار الطلب وتحديث حالته | Pending |
| اختبار رفض صلاحية غير ممنوحة | Pending |
| اختبار RLS وKYC/Storage | Pending |
| مراقبة Logs والأخطاء | Pending |

لا تحول أي نتيجة إلى Passed إلا بدليل فعلي.

## 5) خطة التراجع

1. أوقف استقبال الطلبات الجديدة مؤقتًا إذا ظهر خلل أمني أو مالي.
2. احتفظ بسجلات الخطأ وDeployment ID والـ SHA.
3. أعد Vercel إلى آخر Deployment سليم عبر واجهة Vercel.
4. لا تعكس migrations عشوائيًا؛ اتبع خطة rollback أو restore المختبرة، خصوصًا للتغييرات المالية.
5. أوقف Edge Function المتأثرة أو أعد نسختها السابقة فقط بعد التأكد من توافق قاعدة البيانات.
6. أبلغ المستخدمين المتأثرين بعد تحديد نطاق المشكلة.
7. افتح Incident issue وسجل السبب الجذري والإصلاح والاختبارات.

## 6) قرار الإطلاق

**مسموح بالانتقال إلى Production فقط إذا:**
- كل فحوصات GitHub على SHA الإصدار ناجحة.
- Vercel Deployment حالته Ready والـ alias يشير إليه.
- migrations تمت مراجعتها وتطبيقها على Staging واختبارها.
- مراجعة صلاحيات RLS وKYC وStorage مغلقة أو المخاطر المتبقية معتمدة صراحة.
- Telegram وDiscord اجتازا Smoke Tests.
- اختبارات الطلبات والدفتر المالي والسحب اجتازت Staging.
- خطة التراجع معروفة وقابلة للتنفيذ.

**لا تطلق المدفوعات أو السحب الحقيقيين** إذا بقيت صلاحيات legacy أو مسارات مالية غير مثبتة الحماية.

## 7) روابط المشروع

- Repository: https://github.com/xproboost/xproboost
- Production URL: https://xproboost.vercel.app
- Production readiness tracker: https://github.com/xproboost/xproboost/issues/172
- Admin authorization and RLS audit: https://github.com/xproboost/xproboost/issues/148
- Telegram KYC deduplication fix: https://github.com/xproboost/xproboost/pull/171

---
آخر تحديث: 14 ديسمبر 2026. هذا المستند تشغيلي؛ حدّث حالة كل بوابة بالأدلة الفعلية قبل إعلان الجاهزية.
