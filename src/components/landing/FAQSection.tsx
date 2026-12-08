import { useState } from "react";
import { motion } from "framer-motion";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { HelpCircle, Search, CreditCard, Zap, Users, RotateCcw, ClipboardList, UserRound } from "lucide-react";

const categories = [
  { id: "all", label: "الكل", icon: HelpCircle },
  { id: "service", label: "الخدمات", icon: Zap },
  { id: "order", label: "الطلبات", icon: ClipboardList },
  { id: "payment", label: "الدفع", icon: CreditCard },
  { id: "account", label: "الحساب", icon: UserRound },
];

const faqs = [
  { q: "ما الألعاب المتاحة؟", a: "تظهر الألعاب المفعّلة حالياً في قسم الألعاب. قد تتغير القائمة والخدمات حسب التوفر.", cat: "service" },
  { q: "كيف أنشئ طلباً؟", a: "اختر اللعبة والخدمة، أدخل التفاصيل المطلوبة، ثم راجع السعر النهائي ووسيلة الدفع المتاحة قبل تأكيد الطلب.", cat: "order" },
  { q: "هل يمكنني الطلب بدون حساب؟", a: "نعم، نموذج الطلب السريع يدعم إنشاء طلب كضيف بعد إدخال بيانات تواصل صحيحة. بعض ميزات الحساب والمتابعة تتطلب تسجيل الدخول.", cat: "account" },
  { q: "كيف يُحسب السعر؟", a: "يعتمد السعر على الخدمة والكمية والإضافات والكوبون الصالح إن وجد. يتم التحقق من السعر عند إنشاء الطلب ويظهر لك قبل التأكيد.", cat: "order" },
  { q: "ما طرق الدفع المتاحة؟", a: "تظهر وسائل الدفع النشطة في خطوة الدفع. قد تتغير الوسائل حسب إعدادات المنصة، لذلك اعتمد على الخيارات الظاهرة وقت الطلب.", cat: "payment" },
  { q: "كيف أتابع طلبي؟", a: "احتفظ برقم الطلب بعد إنشائه. إذا كان الطلب مرتبطاً بحسابك، يمكنك متابعة حالته من لوحة العميل.", cat: "order" },
  { q: "هل كل الطلبات تُنفذ فوراً؟", a: "لا. مدة التنفيذ تعتمد على اللعبة والخدمة وتفاصيل الطلب. راجع وصف الخدمة وأي مدة معلنة قبل التأكيد.", cat: "service" },
  { q: "كيف أتواصل مع الدعم؟", a: "استخدم قنوات التواصل المعروضة في الموقع أو بوت Telegram. أوقات الرد قد تختلف حسب التوفر.", cat: "account" },
];

const FAQSection = () => {
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");

  const filtered = faqs.filter((faq) => {
    const matchSearch = !search || faq.q.includes(search) || faq.a.includes(search);
    const matchCategory = activeCategory === "all" || faq.cat === activeCategory;
    return matchSearch && matchCategory;
  });

  return (
    <section id="faq" className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 py-20">
      <motion.div initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} className="text-center mb-10">
        <h2 className="font-display text-3xl md:text-5xl font-bold mb-3">
          الأسئلة <span className="text-primary text-glow">الشائعة</span>
        </h2>
        <p className="text-muted-foreground text-sm sm:text-base max-w-xl mx-auto">
          معلومات عملية عن الكتالوج والطلبات ووسائل الدفع
        </p>
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="mb-6">
        <div className="relative">
          <Search className="absolute right-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="ابحث عن سؤالك..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="w-full glass-card rounded-xl border-glow pr-11 pl-4 py-3 text-sm bg-card/60 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
          {search && (
            <button type="button" onClick={() => setSearch("")} aria-label="مسح البحث" className="absolute left-4 top-1/2 -translate-y-1/2">
              <RotateCcw className="h-3.5 w-3.5 text-muted-foreground hover:text-foreground" />
            </button>
          )}
        </div>
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="flex flex-wrap gap-2 mb-8 justify-center">
        {categories.map((category) => (
          <button
            key={category.id}
            type="button"
            onClick={() => setActiveCategory(category.id)}
            aria-pressed={activeCategory === category.id}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all ${activeCategory === category.id ? "bg-primary text-primary-foreground shadow-lg" : "glass-card border-glow text-muted-foreground hover:text-foreground hover:bg-primary/10"}`}
          >
            <category.icon className="h-3 w-3" />
            {category.label}
          </button>
        ))}
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
        {filtered.length === 0 ? (
          <div className="text-center py-10 text-muted-foreground">
            <HelpCircle className="h-10 w-10 mx-auto mb-3 text-muted-foreground/30" />
            <p className="text-sm">لم نجد نتائج — جرّب كلمات مختلفة</p>
          </div>
        ) : (
          <Accordion type="single" collapsible className="space-y-3">
            {filtered.map((faq) => (
              <AccordionItem key={faq.q} value={faq.q} className="glass-card rounded-xl border-glow px-5 sm:px-6 data-[state=open]:bg-primary/5 transition-colors">
                <AccordionTrigger className="text-right font-display font-bold text-sm sm:text-base hover:text-primary transition-colors [&[data-state=open]]:text-primary py-4">
                  <div className="flex items-center gap-2.5">
                    <HelpCircle className="h-4 w-4 text-primary shrink-0" />
                    {faq.q}
                  </div>
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground text-sm leading-relaxed pb-4 pr-7">
                  {faq.a}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        )}
      </motion.div>
    </section>
  );
};

export default FAQSection;
