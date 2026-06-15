import { motion } from "framer-motion";
import { Clock, Shield, Zap, Trophy, Gift, UserPlus, Headphones, Globe } from "lucide-react";
import featuresBg from "@/assets/sections/features-bg.jpg";
import boosterPro from "@/assets/sections/booster-pro.jpg";

const fadeUp = {
  hidden: { opacity: 0, y: 30 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.08, duration: 0.5, ease: "easeOut" as const },
  }),
};

const features = [
  { icon: Clock, title: "تنفيذ سريع", desc: "إنجاز الطلبات في أقل من 24 ساعة بأيدي خبراء محترفين", gradient: "from-blue-500/20 to-cyan-500/5" },
  { icon: Shield, title: "حماية كاملة", desc: "حسابك محمي بنسبة 100% مع ضمان استرجاع المبلغ", gradient: "from-green-500/20 to-emerald-500/5" },
  { icon: Zap, title: "أفضل الأسعار", desc: "أسعار منافسة وعروض حصرية وكوبونات خصم مستمرة", gradient: "from-yellow-500/20 to-amber-500/5" },
  { icon: Trophy, title: "نسبة نجاح 99%", desc: "فريق محترف بخبرة عالية في جميع الألعاب المدعومة", gradient: "from-purple-500/20 to-violet-500/5" },
  { icon: Gift, title: "مكافآت وهدايا", desc: "اكسب نقاط من كل طلب واستبدلها بخصومات وهدايا مجانية", gradient: "from-pink-500/20 to-rose-500/5" },
  { icon: UserPlus, title: "نظام إحالة", desc: "شارك كود الإحالة واكسب عمولة من كل طلب يتم عبر رابطك", gradient: "from-indigo-500/20 to-blue-500/5" },
  { icon: Headphones, title: "دعم 24/7", desc: "فريق دعم متاح على مدار الساعة لمساعدتك في أي وقت", gradient: "from-teal-500/20 to-cyan-500/5" },
  { icon: Globe, title: "تغطية شاملة", desc: "ندعم أشهر الألعاب في الشرق الأوسط وشمال أفريقيا", gradient: "from-orange-500/20 to-amber-500/5" },
];

const FeaturesSection = () => (
  <section id="features" className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-16 md:py-20">
    <motion.div
      initial={{ opacity: 0 }}
      whileInView={{ opacity: 1 }}
      viewport={{ once: true }}
      className="text-center mb-12"
    >
      <h2 className="font-display text-3xl md:text-5xl font-bold mb-3">
        لماذا <span className="text-primary text-glow">XproBOOST</span>؟
      </h2>
      <p className="text-muted-foreground text-sm sm:text-base max-w-xl mx-auto">
        نقدّم تجربة استثنائية لكل لاعب — أمان، سرعة، وجودة بلا مثيل
      </p>
    </motion.div>
    <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      {features.map((f, i) => (
        <motion.div
          key={f.title}
          custom={i}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          variants={fadeUp}
          whileHover={{ y: -4, transition: { duration: 0.2 } }}
          className={`glass-card rounded-xl p-4 sm:p-5 text-center border-glow group cursor-default bg-gradient-to-br ${f.gradient}`}
        >
          <div className="mx-auto mb-2 sm:mb-3 flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-xl bg-primary/10 group-hover:bg-primary/20 group-hover:scale-110 transition-all duration-300">
            <f.icon className="h-5 w-5 sm:h-6 sm:w-6 text-primary" />
          </div>
          <h3 className="font-display text-sm sm:text-lg font-bold mb-1">{f.title}</h3>
          <p className="text-muted-foreground text-[11px] sm:text-sm leading-relaxed">{f.desc}</p>
        </motion.div>
      ))}
    </div>
  </section>
);

export default FeaturesSection;
