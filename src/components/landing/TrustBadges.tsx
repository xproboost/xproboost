import { motion } from "framer-motion";
import { ClipboardList, Activity, MessageCircle } from "lucide-react";

const TrustBadges = () => (
  <section className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
    <motion.div
      initial={{ opacity: 0 }}
      whileInView={{ opacity: 1 }}
      viewport={{ once: true }}
      className="text-center mb-8"
    >
      <h2 className="font-display text-2xl sm:text-3xl md:text-4xl font-bold mb-2">
        كيف تستخدم <span className="text-primary text-glow">المنصة</span>؟
      </h2>
    </motion.div>

    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      {[
        {
          icon: ClipboardList,
          title: "خطوات واضحة",
          desc: "تفاصيل الخدمة والطلب تظهر لك بوضوح قبل البدء.",
          stat: "01",
          statLabel: "اختر خدمتك",
        },
        {
          icon: Activity,
          title: "متابعة الطلب",
          desc: "تابع حالة طلبك من خلال المنصة بعد إرساله.",
          stat: "02",
          statLabel: "تابع الحالة",
        },
        {
          icon: MessageCircle,
          title: "قنوات مساعدة",
          desc: "تواصل مع الدعم عبر القنوات المتاحة عند الحاجة.",
          stat: "03",
          statLabel: "اطلب المساعدة",
        },
      ].map((item, i) => (
        <motion.div
          key={item.title}
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: i * 0.1 }}
          className="glass-card rounded-xl p-5 sm:p-6 text-center border-glow group"
        >
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 group-hover:bg-primary/20 transition-colors">
            <item.icon className="h-6 w-6 text-primary" />
          </div>
          <div className="font-display text-3xl font-bold text-primary mb-1">{item.stat}</div>
          <div className="text-xs text-muted-foreground mb-2">{item.statLabel}</div>
          <h3 className="font-display text-base font-bold mb-1">{item.title}</h3>
          <p className="text-muted-foreground text-xs leading-relaxed">{item.desc}</p>
        </motion.div>
      ))}
    </div>
  </section>
);

export default TrustBadges;
