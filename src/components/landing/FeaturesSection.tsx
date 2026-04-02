import { motion } from "framer-motion";
import { Clock, Shield, Zap, Trophy, Gift, UserPlus } from "lucide-react";

const fadeUp = {
  hidden: { opacity: 0, y: 30 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.1, duration: 0.5, ease: "easeOut" as const },
  }),
};

const features = [
  { icon: Clock, title: "تنفيذ سريع", desc: "إنجاز الطلبات في أقل من 24 ساعة بأيدي خبراء محترفين" },
  { icon: Shield, title: "حماية كاملة", desc: "حسابك محمي بنسبة 100% مع ضمان استرجاع المبلغ" },
  { icon: Zap, title: "أفضل الأسعار", desc: "أسعار منافسة وعروض حصرية وكوبونات خصم مستمرة" },
  { icon: Trophy, title: "نسبة نجاح 99%", desc: "فريق محترف بخبرة عالية في جميع الألعاب المدعومة" },
  { icon: Gift, title: "مكافآت وهدايا", desc: "اكسب نقاط من كل طلب واستبدلها بخصومات وهدايا مجانية" },
  { icon: UserPlus, title: "نظام إحالة", desc: "شارك كود الإحالة واكسب عمولة من كل طلب يتم عبر رابطك" },
];

const FeaturesSection = () => (
  <section id="features" className="relative z-10 max-w-7xl mx-auto px-6 py-16">
    <motion.h2
      initial={{ opacity: 0 }}
      whileInView={{ opacity: 1 }}
      viewport={{ once: true }}
      className="font-display text-3xl md:text-5xl font-bold text-center mb-10"
    >
      لماذا <span className="text-primary text-glow">XproBOOST</span>؟
    </motion.h2>
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {features.map((f, i) => (
        <motion.div
          key={f.title}
          custom={i}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          variants={fadeUp}
          whileHover={{ y: -4, transition: { duration: 0.2 } }}
          className="glass-card rounded-xl p-5 text-center border-glow group cursor-default"
        >
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 group-hover:bg-primary/20 transition-colors">
            <f.icon className="h-6 w-6 text-primary" />
          </div>
          <h3 className="font-display text-lg font-bold mb-1.5">{f.title}</h3>
          <p className="text-muted-foreground text-sm">{f.desc}</p>
        </motion.div>
      ))}
    </div>
  </section>
);

export default FeaturesSection;
