import { motion } from "framer-motion";
import { Trophy, Diamond, GraduationCap, Swords, TrendingUp, Crown, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

const fadeUp = {
  hidden: { opacity: 0, y: 30 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.08, duration: 0.5, ease: "easeOut" as const },
  }),
};

const serviceTypes = [
  {
    icon: Trophy,
    emoji: "🏆",
    title: "رفع الرتبة",
    desc: "وصّل حسابك لأعلى رانك بأيدي محترفين",
    color: "from-yellow-500/20 to-yellow-600/5",
  },
  {
    icon: Diamond,
    emoji: "💎",
    title: "شحن الألعاب",
    desc: "شحن UC، جواهر، وعملات لكل الألعاب",
    color: "from-blue-500/20 to-blue-600/5",
  },
  {
    icon: GraduationCap,
    emoji: "🎓",
    title: "تدريب احترافي",
    desc: "تعلّم من أفضل اللاعبين وطوّر مهاراتك",
    color: "from-green-500/20 to-green-600/5",
  },
  {
    icon: Swords,
    emoji: "⚔️",
    title: "تحديات وأحداث",
    desc: "إنجاز التحديات الصعبة والأحداث الخاصة",
    color: "from-red-500/20 to-red-600/5",
  },
  {
    icon: TrendingUp,
    emoji: "📈",
    title: "دفع كؤوس",
    desc: "رفع عدد الكؤوس والنقاط بسرعة",
    color: "from-purple-500/20 to-purple-600/5",
  },
  {
    icon: Crown,
    emoji: "👑",
    title: "برستيج وفارمنج",
    desc: "فتح المحتوى المتقدم وجمع الموارد",
    color: "from-amber-500/20 to-amber-600/5",
  },
];

interface ServicesOverviewProps {
  onScrollToOrder: () => void;
}

const ServicesOverview = ({ onScrollToOrder }: ServicesOverviewProps) => (
  <section className="relative z-10 max-w-7xl mx-auto px-6 py-16">
    <motion.div
      initial={{ opacity: 0 }}
      whileInView={{ opacity: 1 }}
      viewport={{ once: true }}
      className="text-center mb-12"
    >
      <h2 className="font-display text-3xl md:text-5xl font-bold mb-3">
        خدماتنا <span className="text-primary text-glow">المتكاملة</span>
      </h2>
      <p className="text-muted-foreground text-base max-w-xl mx-auto">
        نقدّم كل ما يحتاجه اللاعب — من التعزيز والشحن إلى التدريب والتحديات
      </p>
    </motion.div>

    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {serviceTypes.map((s, i) => (
        <motion.div
          key={s.title}
          custom={i}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          variants={fadeUp}
          whileHover={{ y: -6, transition: { duration: 0.2 } }}
          onClick={onScrollToOrder}
          className="glass-card rounded-xl overflow-hidden border-glow group cursor-pointer"
        >
          <div className={`bg-gradient-to-br ${s.color} p-6`}>
            <div className="flex items-center gap-3 mb-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-background/50 backdrop-blur-sm border border-border/30 text-xl">
                {s.emoji}
              </div>
              <h3 className="font-display text-lg font-bold">{s.title}</h3>
            </div>
            <p className="text-muted-foreground text-sm leading-relaxed">
              {s.desc}
            </p>
          </div>
        </motion.div>
      ))}
    </div>

    <motion.div
      initial={{ opacity: 0 }}
      whileInView={{ opacity: 1 }}
      viewport={{ once: true }}
      className="text-center mt-10"
    >
      <Button
        size="lg"
        className="glow-primary font-display px-8"
        onClick={onScrollToOrder}
      >
        تصفّح الخدمات واطلب الآن
        <ArrowLeft className="h-4 w-4 mr-2" />
      </Button>
    </motion.div>
  </section>
);

export default ServicesOverview;
