import { motion } from "framer-motion";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { HelpCircle } from "lucide-react";

const faqs = [
  {
    q: "ما هي خدمات التعزيز؟",
    a: "خدمات التعزيز هي خدمات احترافية يقوم فيها لاعبون محترفون برفع رانك حسابك في الألعاب التنافسية للوصول إلى المستوى الذي تريده بأسرع وقت وبأمان كامل.",
  },
  {
    q: "هل حسابي آمن؟",
    a: "نعم، أمان حسابك أولويتنا القصوى. نستخدم VPN لحماية حسابك ونضمن عدم استخدام أي برامج غش. في حالة حدوث أي مشكلة، نقدم ضمان استرجاع كامل.",
  },
  {
    q: "كم يستغرق التعزيز؟",
    a: "يعتمد الوقت على الرانك الحالي والمطلوب واللعبة. معظم الطلبات تُنجز خلال 24-72 ساعة. يمكنك متابعة تقدم طلبك مباشرة من لوحة التحكم أو عبر بوت تلجرام.",
  },
  {
    q: "ما طرق الدفع المتاحة؟",
    a: "ندعم الدفع عبر المحفظة الإلكترونية، فودافون كاش، واتصالات كاش، وتحويل بنكي. يمكنك شحن رصيدك والدفع مباشرة من محفظتك في المنصة.",
  },
  {
    q: "كيف أتابع طلبي؟",
    a: "بعد تقديم الطلب، يمكنك متابعة حالته من لوحة التحكم أو بوت تلجرام. ستتلقى إشعارات فورية عند كل تحديث في حالة طلبك.",
  },
  {
    q: "هل يمكنني إلغاء الطلب؟",
    a: "نعم، يمكنك إلغاء الطلب قبل بدء التنفيذ واسترجاع المبلغ كاملاً. بعد بدء التنفيذ، يمكنك فتح نزاع وسيتم مراجعته من قبل فريق الدعم.",
  },
  {
    q: "كيف أصبح معزز في المنصة؟",
    a: "يمكنك التسجيل كمعزز عبر بوت تلجرام واختيار الألعاب التي تتقنها. بعد الموافقة، ستبدأ باستلام الطلبات وكسب الأرباح من كل طلب تُنجزه.",
  },
  {
    q: "هل يوجد نظام إحالة؟",
    a: "نعم! يمكنك مشاركة رابط الإحالة الخاص بك وكسب عمولة من كل طلب يُنفذ عبر رابطك. كلما زادت إحالاتك، زادت أرباحك.",
  },
];

const FAQSection = () => (
  <section className="relative z-10 max-w-4xl mx-auto px-6 py-20">
    <motion.div initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} className="text-center mb-12">
      <h2 className="font-display text-4xl md:text-5xl font-bold mb-4">
        الأسئلة <span className="text-primary text-glow">الشائعة</span>
      </h2>
      <p className="text-muted-foreground text-lg max-w-xl mx-auto">
        إجابات على أكثر الأسئلة شيوعاً حول خدماتنا
      </p>
    </motion.div>

    <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
      <Accordion type="single" collapsible className="space-y-3">
        {faqs.map((faq, i) => (
          <AccordionItem
            key={i}
            value={`faq-${i}`}
            className="glass-card rounded-xl border-glow px-6 data-[state=open]:bg-primary/5 transition-colors"
          >
            <AccordionTrigger className="text-right font-display font-bold text-base md:text-lg hover:text-primary transition-colors [&[data-state=open]]:text-primary py-5">
              <div className="flex items-center gap-3">
                <HelpCircle className="h-5 w-5 text-primary shrink-0" />
                {faq.q}
              </div>
            </AccordionTrigger>
            <AccordionContent className="text-muted-foreground text-sm md:text-base leading-relaxed pb-5 pr-8">
              {faq.a}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </motion.div>
  </section>
);

export default FAQSection;
