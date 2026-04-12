import { useState } from "react";
import { motion } from "framer-motion";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { HelpCircle, Search, Shield, CreditCard, Zap, Users, RotateCcw } from "lucide-react";

const categories = [
  { id: "all", label: "الكل", icon: HelpCircle },
  { id: "service", label: "الخدمات", icon: Zap },
  { id: "payment", label: "الدفع", icon: CreditCard },
  { id: "security", label: "الأمان", icon: Shield },
  { id: "other", label: "أخرى", icon: Users },
];

const faqs = [
  { q: "ما هي خدمات التعزيز؟", a: "خدمات التعزيز هي خدمات احترافية يقوم فيها لاعبون محترفون برفع رانك حسابك في الألعاب التنافسية للوصول إلى المستوى الذي تريده بأسرع وقت وبأمان كامل.", cat: "service" },
  { q: "هل حسابي آمن؟", a: "نعم، أمان حسابك أولويتنا القصوى. نستخدم VPN لحماية حسابك ونضمن عدم استخدام أي برامج غش. في حالة حدوث أي مشكلة، نقدم ضمان استرجاع كامل.", cat: "security" },
  { q: "كم يستغرق التعزيز؟", a: "يعتمد الوقت على الرانك الحالي والمطلوب واللعبة. معظم الطلبات تُنجز خلال 24-72 ساعة. يمكنك متابعة تقدم طلبك مباشرة من لوحة التحكم أو عبر بوت تلجرام.", cat: "service" },
  { q: "ما طرق الدفع المتاحة؟", a: "ندعم الدفع عبر المحفظة الإلكترونية، فودافون كاش، واتصالات كاش، وتحويل بنكي. يمكنك شحن رصيدك والدفع مباشرة من محفظتك في المنصة.", cat: "payment" },
  { q: "كيف أتابع طلبي؟", a: "بعد تقديم الطلب، يمكنك متابعة حالته من لوحة التحكم أو بوت تلجرام. ستتلقى إشعارات فورية عند كل تحديث في حالة طلبك.", cat: "service" },
  { q: "هل يمكنني إلغاء الطلب؟", a: "نعم، يمكنك إلغاء الطلب قبل بدء التنفيذ واسترجاع المبلغ كاملاً. بعد بدء التنفيذ، يمكنك فتح نزاع وسيتم مراجعته من قبل فريق الدعم.", cat: "payment" },
  { q: "كيف أصبح معزز في المنصة؟", a: "يمكنك التسجيل كمعزز عبر بوت تلجرام واختيار الألعاب التي تتقنها. بعد الموافقة، ستبدأ باستلام الطلبات وكسب الأرباح من كل طلب تُنجزه.", cat: "other" },
  { q: "هل يوجد نظام إحالة؟", a: "نعم! يمكنك مشاركة رابط الإحالة الخاص بك وكسب عمولة من كل طلب يُنفذ عبر رابطك. كلما زادت إحالاتك، زادت أرباحك.", cat: "other" },
  { q: "هل يوجد ضمان استرجاع؟", a: "نعم، نقدم ضمان استرجاع كامل في حالة عدم إتمام الطلب أو حدوث أي مشكلة في حسابك بسبب خدماتنا.", cat: "security" },
  { q: "كيف يتم حماية بيانات الدفع؟", a: "نستخدم تشفير متقدم لحماية جميع بيانات الدفع. لا نخزن معلومات بطاقات الائتمان مباشرة ونتعامل مع بوابات دفع موثوقة.", cat: "security" },
];

const FAQSection = () => {
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");

  const filtered = faqs.filter(f => {
    const matchSearch = !search || f.q.includes(search) || f.a.includes(search);
    const matchCat = activeCategory === "all" || f.cat === activeCategory;
    return matchSearch && matchCat;
  });

  return (
    <section id="faq" className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 py-20">
      <motion.div initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} className="text-center mb-10">
        <h2 className="font-display text-3xl md:text-5xl font-bold mb-3">
          الأسئلة <span className="text-primary text-glow">الشائعة</span>
        </h2>
        <p className="text-muted-foreground text-sm sm:text-base max-w-xl mx-auto">
          إجابات على أكثر الأسئلة شيوعاً حول خدماتنا
        </p>
      </motion.div>

      {/* Search */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        className="mb-6"
      >
        <div className="relative">
          <Search className="absolute right-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="ابحث عن سؤالك..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full glass-card rounded-xl border-glow pr-11 pl-4 py-3 text-sm bg-card/60 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
          {search && (
            <button onClick={() => setSearch("")} className="absolute left-4 top-1/2 -translate-y-1/2">
              <RotateCcw className="h-3.5 w-3.5 text-muted-foreground hover:text-foreground" />
            </button>
          )}
        </div>
      </motion.div>

      {/* Categories */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        className="flex flex-wrap gap-2 mb-8 justify-center"
      >
        {categories.map(cat => (
          <button
            key={cat.id}
            onClick={() => setActiveCategory(cat.id)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
              activeCategory === cat.id
                ? "bg-primary text-primary-foreground shadow-lg"
                : "glass-card border-glow text-muted-foreground hover:text-foreground hover:bg-primary/10"
            }`}
          >
            <cat.icon className="h-3 w-3" />
            {cat.label}
          </button>
        ))}
      </motion.div>

      {/* FAQ List */}
      <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
        {filtered.length === 0 ? (
          <div className="text-center py-10 text-muted-foreground">
            <HelpCircle className="h-10 w-10 mx-auto mb-3 text-muted-foreground/30" />
            <p className="text-sm">لم نجد نتائج — جرب كلمات مختلفة</p>
          </div>
        ) : (
          <Accordion type="single" collapsible className="space-y-3">
            {filtered.map((faq, i) => (
              <AccordionItem
                key={i}
                value={`faq-${i}`}
                className="glass-card rounded-xl border-glow px-5 sm:px-6 data-[state=open]:bg-primary/5 transition-colors"
              >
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
