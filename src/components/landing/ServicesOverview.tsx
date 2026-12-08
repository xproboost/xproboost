import { motion } from "framer-motion";
import { Trophy, Diamond, GraduationCap, Swords, TrendingUp, Crown, ArrowLeft, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import servicesHero from "@/assets/sections/services-hero.jpg";

const fadeUp = {
  hidden: { opacity: 0, y: 30 },
  visible: (i: number) => ({
    opacity: 1, y: 0,
    transition: { delay: i * 0.08, duration: 0.5, ease: "easeOut" as const },
  }),
};

const serviceTypes = [
  { icon: Trophy, emoji: "🏆", title: "رفع الرتبة", desc: "وصّل حسابك لأعلى رانك بأيدي محترفين", color: "from-yellow-500/20 to-yellow-600/5" },
  { icon: Diamond, emoji: "💎", title: "شحن الألعاب", desc: "شحن UC، جواهر، وعملات لكل الألعاب", color: "from-blue-500/20 to-blue-600/5" },
  { icon: GraduationCap, emoji: "🎓", title: "تدريب احترافي", desc: "تعلّم من أفضل اللاعبين وطوّر مهاراتك", color: "from-green-500/20 to-green-600/5" },
  { icon: Swords, emoji: "⚔️", title: "تحديات وأحداث", desc: "إنجاز التحديات الصعبة والأحداث الخاصة", color: "from-red-500/20 to-red-600/5" },
  { icon: TrendingUp, emoji: "📈", title: "دفع كؤوس", desc: "رفع عدد الكؤوس والنقاط بسرعة", color: "from-purple-500/20 to-purple-600/5" },
  { icon: Crown, emoji: "👑", title: "برستيج وفارمنج", desc: "فتح المحتوى المتقدم وجمع الموارد", color: "from-amber-500/20 to-amber-600/5" },
];

interface ServicesOverviewProps {
  onScrollToOrder: () => void;
}

const ServicesOverview = ({ onScrollToOrder }: ServicesOverviewProps) => (
  <section className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-16 md:py-20">
    {/* Cinematic banner */}
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      className="relative mb-10 sm:mb-14 rounded-2xl sm:rounded-3xl overflow-hidden border border-primary/20 shadow-[0_20px_80px_-20px_hsl(var(--primary)/0.4)]"
    >
      <img
        src={servicesHero}
        alt="عرض الخدمات"
        loading="lazy"
        decoding="async"
        width={1920}
        height={1080}
        className="w-full h-44 sm:h-64 md:h-80 object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-background via-background/70 to-background/20" />
      <div className="absolute inset-0 bg-gradient-to-l from-background/80 via-transparent to-transparent" />
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/15 border border-primary/30 backdrop-blur-sm mb-2 sm:mb-3">
          <Sparkles className="h-3 w-3 text-primary" />
          <span className="text-[10px] sm:text-xs font-bold text-primary font-display">خدمات متنوعة للاعبين</span>
        </div>
        <h2 className="font-display text-2xl sm:text-4xl md:text-5xl font-bold mb-1 sm:mb-2 drop-shadow-2xl">
          خدماتنا <span className="text-primary text-glow-strong">المتكاملة</span>
        </h2>
        <p className="text-muted-foreground text-xs sm:text-sm md:text-base max-w-xl">
          كل ما يحتاجه اللاعب المحترف — تعزيز، شحن، تدريب، وتحديات
        </p>
      </div>
    </motion.div>

    <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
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
          <div className={`bg-gradient-to-br ${s.color} p-4 sm:p-6`}>
            <div className="flex items-center gap-2 sm:gap-3 mb-2 sm:mb-3">
              <div className="flex h-9 w-9 sm:h-11 sm:w-11 items-center justify-center rounded-xl bg-background/50 backdrop-blur-sm border border-border/30 text-base sm:text-xl group-hover:scale-110 transition-transform">
                {s.emoji}
              </div>
              <h3 className="font-display text-sm sm:text-lg font-bold">{s.title}</h3>
            </div>
            <p className="text-muted-foreground text-[11px] sm:text-sm leading-relaxed">{s.desc}</p>
          </div>
        </motion.div>
      ))}
    </div>

    <motion.div
      initial={{ opacity: 0 }}
      whileInView={{ opacity: 1 }}
      viewport={{ once: true }}
      className="text-center mt-8 sm:mt-10"
    >
      <Button size="lg" className="glow-primary font-display px-8 group" onClick={onScrollToOrder}>
        تصفّح الخدمات واطلب الآن
        <ArrowLeft className="h-4 w-4 mr-2 group-hover:-translate-x-1 transition-transform" />
      </Button>
    </motion.div>
  </section>
);

export default ServicesOverview;
