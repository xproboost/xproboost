
## نظرة عامة
نطاق كبير: 4 محاور رئيسية سنشتغل عليها بالترتيب. أي محور يمكن تعطيله من ردك قبل الموافقة.

---

## المحور 1 — Bottom Tab Bar للموبايل (لكل اللوحات)

**مكوّن موحّد جديد:** `src/components/mobile/MobileTabBar.tsx`
- ثابت أسفل الشاشة (`fixed bottom-0`) على `md:hidden` فقط
- ارتفاع ~68px + safe-area-inset-bottom
- خلفية Glassmorphism (`backdrop-blur-xl bg-background/80`) + خط علوي neon أحمر
- 5 عناصر فقط لكل دور مع أيقونة نشطة/غير نشطة + مؤشر نقطة نيون
- زر Menu (⋯) يفتح Drawer شامل بباقي الصفحات

**التخصيص لكل دور:**
| الدور | التبويبات الخمسة |
|------|------------------|
| Client | الرئيسية · طلباتي · المحفظة · الدردشة · المزيد |
| Booster | لوحتي · طلباتي · التحديات · الدردشة · المزيد |
| Admin | الرئيسية · الطلبات · المستخدمون · المدفوعات · المزيد |
| Employee/Marketer/Seller | مخصص لكل دور |

**تعديل `DashboardLayout.tsx`:**
- إخفاء Sidebar على الموبايل (`hidden md:flex`)
- إضافة `<MobileTabBar />` + padding سفلي `pb-20 md:pb-0`
- Header موبايل مبسّط (شعار + إشعارات + أفاتار)

---

## المحور 2 — Stepper طلب احترافي متعدد المراحل

**مكوّن جديد:** `src/components/order/OrderWizard.tsx`
- 4 خطوات: **اللعبة → الخدمة → التفاصيل → الدفع والتأكيد**
- Progress bar علوي بأرقام + خط نيون متحرك (framer-motion)
- كل خطوة كارت مستقل مع animation `fade-in + slide`
- أزرار **رجوع/التالي** ثابتة أسفل الشاشة (Sticky)
- Validation لكل خطوة قبل الانتقال
- **Sticky Order Summary** على الديسكتوب (يمين) وBottom Sheet على الموبايل يفتح بضغطة
  - يعرض: اللعبة، الخدمة، الكمية، الخصم، السعر النهائي بتحديث لحظي

**استبدال قسم الطلب الحالي في `Index.tsx`** بـ `OrderWizard`.

---

## المحور 3 — بطاقات دفع محسّنة

**مكوّن جديد:** `src/components/order/PaymentMethodCard.tsx`
- شكل موحّد: أيقونة/شعار كبير + اسم + مدة التنفيذ + شارة "الأكثر استخداماً"
- Radio group بصري (بدل قائمة عادية) — الكارت المختار يظهر بحدود نيون + توهج
- عند الاختيار: يظهر panel داخلي بـ:
  - رقم/بيانات الدفع مع زر **نسخ** (`Copy` icon)
  - تعليمات مرقّمة (1-2-3)
  - حقل **رفع إثبات الدفع** مع معاينة صورة + سحب وإفلات
- طرق الدفع (تُقرأ من `payment_methods` بالفعل): InstaPay, Vodafone Cash, Etisalat Cash, USDT (TRC20/BEP20), Wallet Balance

**صفحة تأكيد الطلب:** `src/pages/OrderSuccess.tsx`
- Animation نجاح (Checkmark مع scale-in)
- كود الطلب كبير + زر نسخ
- ملخص الطلب + الحالة الحالية
- روابط: متابعة في الحساب · دردشة الدعم · إرسال للتلجرام

---

## المحور 4 — الصور الاحترافية

استخدام `imagegen` لتوليد صور بأسلوب موحّد (Cyber Neon Esports، خلفية داكنة، توهج أحمر):

1. **أيقونات طرق الدفع** (5 صور PNG شفافة، 512×512):
   InstaPay, Vodafone Cash, Etisalat Cash, USDT crypto, Wallet
2. **بانرات خطوات الطلب** (4 صور 1024×512):
   اختيار لعبة، اختيار خدمة، تفاصيل، دفع
3. **صور خدمات/مميزات** (3 صور 1024×1024): توسّع قسم Features
4. **أفاتارات تيستيمونيالز** (4 صور 512×512): وجوه لاعبين متنوعة

جميع الصور تُرفع عبر `lovable-assets` وتُشار إليها كـ `.asset.json`.

---

## ملفات ستُنشأ/تُعدَّل
**جديد:**
- `src/components/mobile/MobileTabBar.tsx`
- `src/components/mobile/MobileMoreDrawer.tsx`
- `src/components/mobile/MobileHeader.tsx`
- `src/components/order/OrderWizard.tsx` + `Step1Game.tsx` `Step2Service.tsx` `Step3Details.tsx` `Step4Payment.tsx`
- `src/components/order/OrderSummarySticky.tsx`
- `src/components/order/PaymentMethodCard.tsx`
- `src/components/order/ProofUploader.tsx`
- `src/pages/OrderSuccess.tsx`
- `src/config/mobileNav.ts` (خرائط التبويبات حسب الدور)
- ~15 ملف `.asset.json` للصور

**معدَّل:**
- `src/components/DashboardLayout.tsx` (إخفاء Sidebar موبايل + tab bar)
- `src/pages/Index.tsx` (استبدال قسم الطلب بـ Wizard)
- `src/App.tsx` (route `/order/success`)
- `src/index.css` (safe-area utilities + توهجات دفع)

---

## ملاحظات تقنية
- لن يُعدَّل أي منطق backend (RLS, edge functions, tables) — تحسينات UI/UX بحتة.
- عمود `payment_methods.logo_url` موجود، سنملؤه بالصور المولّدة.
- كل الصور بأسلوب سينمائي موحّد لضمان تناسق بصري.
- ترتيب التنفيذ: **المحور 1 → 2 → 3 → 4** (يمكنك طلب البدء بواحد فقط).

هل أبدأ التنفيذ بالترتيب المقترح؟
