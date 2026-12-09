# XproBOOST

منصة لخدمات الألعاب والشحن والتعزيز. هذا المستودع يحتوي على تطبيق الويب ومكونات الواجهة وتكامل Supabase وملفات التطوير.

## روابط المشروع

- GitHub: https://github.com/xproboost/xproboost
- Lovable: https://lovable.dev/projects/950a446e-5b14-42e6-8956-9a93bbb53dd0
- Supabase project: `dmwvdyhmcgxzgcxhseur`

## حالة التطوير

فرع العمل الحالي هو `feat/xpro-global-landing-bots`. التغييرات الموجودة عليه مخصصة للمراجعة والاختبار. لا تعتبر أي ميزة مكتملة أو جاهزة للإنتاج لمجرد وجود كودها في المستودع. لم يتم دمج هذه التحديثات إلى `main` أو اعتماد نشر Production.

**دليل تسليم المشروع بالعربية:** [docs/PROJECT_HANDOFF_AR.md](docs/PROJECT_HANDOFF_AR.md)

## التقنيات

- React 18 + TypeScript
- Vite
- Tailwind CSS + shadcn/ui
- Supabase
- Vitest + ESLint

## متطلبات التشغيل

- Node.js بإصدار حديث متوافق مع Vite
- npm

## التشغيل المحلي

```bash
git clone https://github.com/xproboost/xproboost.git
cd xproboost
git checkout feat/xpro-global-landing-bots
npm install
```

انسخ `.env.example` إلى `.env` وأدخل بيانات مشروع Supabase الخاص ببيئة التطوير. لا تضع أي مفاتيح سرية في متغيرات تبدأ بـ `VITE_`.

```bash
npm run dev
```

## أوامر الفحص

```bash
npm run lint
npm test
npm run build
```

## تكامل Telegram وDiscord

ملفات المعالجة الخلفية موجودة في `integrations/staged-functions` كملفات مرحلية فقط. لم يتم نشرها على Supabase المشترك. اقرأ [integrations/staged-functions/README.md](integrations/staged-functions/README.md) قبل أي إعداد أو نشر.

## المساهمة والتعديلات

- نفّذ التعديلات على فرع تطوير، وليس مباشرة على `main`.
- لا ترفع ملفات البيئة أو كلمات المرور أو مفاتيح API.
- شغّل lint والاختبارات وbuild قبل فتح Pull Request.
- اختبر Preview deployment قبل الدمج.
- لا تنشر إلى Production أو تغيّر قاعدة البيانات الحية دون موافقة صريحة ومراجعة مناسبة.

## ملاحظة

الأسعار، المدفوعات، صلاحيات الإدارة، تكاملات البوتات، وعمليات الطلب تحتاج اختبارات تشغيلية على بيئة آمنة قبل اعتبارها جاهزة تجاريًا.
