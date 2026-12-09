# XproBOOST — Project Handoff (Arabic)

> هذه الوثيقة تصف حالة فرع التطوير، ولا تعني أن جميع وظائف المنصة أصبحت مكتملة أو جاهزة للإنتاج.

## المستودع والفروع

- Repository: https://github.com/xproboost/xproboost
- Working branch: `feat/xpro-global-landing-bots`
- Default branch: `main`
- Lovable project: https://lovable.dev/projects/950a446e-5b14-42e6-8956-9a93bbb53dd0
- Supabase project ref: `dmwvdyhmcgxzgcxhseur`
- Vercel project: `xproboost`

اعمل على فرع التطوير، واحتفظ بـ `main` للإصدارات المعتمدة. لا تدمج أو تنشر إلى Production قبل المراجعة والموافقة.

## تشغيل المشروع محليًا

المشروع مبني باستخدام React وTypeScript وVite وTailwind CSS.

```bash
git clone https://github.com/xproboost/xproboost.git
cd xproboost
git checkout feat/xpro-global-landing-bots
npm install
```

أنشئ ملف `.env` محليًا بالاعتماد على `.env.example`، ثم أضف بيانات Supabase العامة الخاصة ببيئة التطوير:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
VITE_SUPABASE_PROJECT_ID=YOUR_PROJECT_REF
```

لا تضع Service Role Key أو كلمات مرور أو Bot Tokens في متغيرات VITE أو داخل ملفات الواجهة أو Git.

```bash
npm run dev
npm run lint
npm test
npm run build
```

## ما هو موجود في فرع التطوير

- تطبيق الواجهة الأمامية ومكوناته وصفحاته.
- إعدادات المشروع واعتماديات npm وملفات القفل.
- تكامل Supabase وملفات الإعداد والهجرات والاختبارات الموجودة بالمستودع.
- مستندات هندسة المحفظة والسجل المالي والموردين.
- ملفات تكامل Telegram وDiscord الموضوعة عمدًا في `integrations/staged-functions` كنسخ مرحلية.
- تحسينات واجهة صفحة البداية وكتالوج الألعاب: إزالة شريط ألعاب مكرر، إزالة عنصر رجوع مكرر، وتوحيد بطاقات الألعاب وتقليل مؤثرات 3D.

## ما لم يتم اعتماده أو إثبات اكتماله

- نشر وظائف Telegram أو Discord على مشروع Supabase المشترك.
- إضافة أسرار البوتات أو التحقق من إعدادها.
- اختبار رحلة شراء كاملة من الواجهة حتى التسوية الفعلية.
- التحقق من جميع أسعار الموردين المباشرة وتحديثها آليًا.
- اعتماد كل صفحات لوحة الإدارة وصلاحياتها على قاعدة البيانات الحية.
- دمج فرع التطوير في `main` أو نشره على Production.

وجود كود أو شاشة في المستودع لا يعني وحده أن التكامل يعمل في البيئة الحية.

## تكاملات البوتات

راجع `integrations/staged-functions/README.md`. لا تنقل الملفات إلى `supabase/functions` ولا تنشرها قبل مراجعة schema وRLS وإضافة الأسرار في Supabase Dashboard وإجراء اختبار على مشروع غير إنتاجي والحصول على موافقة مالك المشروع.

## قائمة مراجعة قبل أي إصدار

- [ ] مراجعة صور وأيقونات جميع الألعاب على الهاتف والكمبيوتر.
- [ ] اختبار البحث والفلاتر وروابط الخدمات والطلبات.
- [ ] اختبار تسجيل الدخول والخروج واستعادة كلمة المرور.
- [ ] مراجعة كل صفحات لوحة الإدارة والتنقل وحالات التحميل/الخطأ/الفراغ.
- [ ] التأكد من أن الأسعار والحسابات تأتي من مصدر موثوق على الخادم، لا من قيم يرسلها المتصفح.
- [ ] اختبار صلاحيات المستخدمين وRLS وعدم كشف بيانات الإدارة.
- [ ] اختبار Telegram وDiscord في بيئة تجريبية.
- [ ] تشغيل lint والاختبارات وbuild وإصلاح أي فشل.
- [ ] مراجعة سجل التغييرات وفتح Pull Request إلى `main`.
- [ ] أخذ موافقة صريحة قبل أي نشر Production.

## طريقة إرسال التعديلات

1. أنشئ فرعًا جديدًا من فرع التطوير أو واصل العمل عليه.
2. نفّذ تعديلًا محددًا في كل commit.
3. شغّل الفحوصات محليًا.
4. ارفع التعديلات إلى GitHub.
5. راجع Preview deployment واختبره.
6. افتح Pull Request إلى `main` عند الجاهزية؛ لا تدمجه تلقائيًا.

## ملاحظات الأمان

- لا ترفع ملفات `.env` أو مفاتيح API أو كلمات المرور أو بيانات العملاء.
- استخدم أسرار GitHub Actions وSupabase Secrets عند الحاجة.
- لا تستخدم Service Role Key في المتصفح مطلقًا.
- لا تنفذ تغييرات قاعدة بيانات مدمرة أو تغييرات على بيانات المستخدمين دون نسخة احتياطية ومراجعة.
