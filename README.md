# XproBOOST

منصة لخدمات الألعاب والشحن والتعزيز. يحتوي هذا المستودع على تطبيق الويب، ولوحات المستخدمين والإدارة، وتكامل Supabase، ووظائف البوتات.

## روابط المشروع

- الموقع: https://xproboost.vercel.app
- GitHub: https://github.com/xproboost/xproboost
- Lovable: https://lovable.dev/projects/950a446e-5b14-42e6-8956-9a93bbb53dd0
- Supabase project: `dmwvdyhmcgxzgcxhseur`

## الحالة التشغيلية المعروفة

آخر حالة تم التحقق منها في 9 ديسمبر 2026:

- فرع `main` يحتوي على التطبيق المعتمد.
- Discord Edge Function منشور وحالته ACTIVE، الإصدار 10.
- Telegram Edge Function حالته ACTIVE، الإصدار 1؛ لم يتغير أثناء تحديث Discord الأخير.
- موقع `xproboost.vercel.app` مرتبط بنشر Production حالي وتم التحقق من استجابته.
- PR #67 أضاف أسماء ثنائية اللغة لقنوات ورتب الألعاب، مع إعادة تسمية آمنة للموارد المعروفة عند تشغيل `/setup`.
- الاختبارات الآلية لا تثبت وحدها نجاح كل رحلة مستخدم حية. يلزم اختبار Discord من داخل السيرفر، واختبار الموقع بحسابات ذات أدوار مختلفة.

لا تعتبر أي وظيفة مكتملة تجاريًا لمجرد وجود واجهتها أو كودها. راجع القيود أدناه وسجل الاختبارات قبل اعتماد أي ميزة.

## التقنيات

- React 18 + TypeScript + Vite
- Tailwind CSS وshadcn/ui
- Supabase Auth / Postgres / Edge Functions
- Vitest وESLint وGitHub Actions
- Vercel لاستضافة واجهة الويب

## التشغيل المحلي

يتطلب المشروع Node.js حديثًا وnpm.

```bash
git clone https://github.com/xproboost/xproboost.git
cd xproboost
npm install
cp .env.example .env
npm run dev
```

املأ متغيرات Supabase العامة المطلوبة في `.env` من بيئة التطوير فقط. لا تضع Service Role Key أو Bot Tokens أو كلمات مرور في متغيرات تبدأ بـ `VITE_` أو في ملفات Git.

## أوامر الفحص

```bash
npm run lint
npm test
npm run build
```

## البوتات

- Discord: `supabase/functions/discord-bot/index.ts` هو مصدر وظيفة الإنتاج؛ الإصدار المنشور المعروف v10.
- Telegram: وظيفة الإنتاج `telegram-bot` نشطة بالإصدار المعروف v1.
- راجع `integrations/staged-functions/README.md` لفهم حدود التشغيل والإعداد.
- Discord يعمل عبر HTTP Interactions، وليس Gateway دائمًا؛ لذلك لا يراقب الرسائل العادية أو أحداث دخول الأعضاء أو الصوت بشكل مستمر.
- لا تشارك مفاتيح أو Tokens داخل المحادثات أو Issues أو Pull Requests.

## ضوابط مالية وأمنية

- لا تُجرِ تعديلات مباشرة على أرصدة المحافظ أو قيود دفتر الأستاذ أو الطلبات أو المدفوعات أو السحوبات دون مراجعة مستقلة واختبارات معزولة ونسخة احتياطية.
- بعض إجراءات السحب والمزايدات ما زالت متوقفة احترازيًا في البوت؛ لا تعلن تفعيلها قبل اعتماد منطقها الذري واختبارها.
- تحذيرات Supabase من نوع SECURITY DEFINER تحتاج مراجعة دلالية لكل دالة؛ لا تُلغَ صلاحيات `create_order` أو `validate_coupon` أو `get_public_payment_methods` عشوائيًا لأنها تخدم تدفقات عامة مقصودة.
- لا تمنح البوت صلاحية Administrator لمجرد تجاوز خطأ.
- لا تحذف قنوات أو رتب أو بيانات موجودة لمجرد أنها تبدو قديمة؛ افحص المحتوى والصلاحيات والاعتماديات أولًا.

## أسلوب التطوير والنشر

1. أنشئ فرعًا مستقلًا لكل مجموعة تغييرات.
2. شغّل فحوصات TypeScript/Deno وVite وESLint والاختبارات وCodeQL عند انطباقها.
3. راجع نتائج الاختبارات، ثم افتح Pull Request.
4. لا تدمج أو تنشر إلا بعد نجاح الاختبارات وموافقة صاحب المشروع.
5. اختبر Preview أو بيئة معزولة قبل أي تغيير يمس الإنتاج.
6. دوّن رقم إصدار Edge Function بعد النشر، واختبر الوظيفة فعليًا من واجهتها.

راجع `docs/PROJECT_HANDOFF_AR.md` للتسليم الفني التفصيلي.
