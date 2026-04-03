import { motion } from "framer-motion";
import { Gamepad2, Star, Coins, ArrowLeft, CheckCircle } from "lucide-react";

const fadeUp = {
  hidden: { opacity: 0, y: 30 },
  visible: (i: number) => ({
    opacity: 1, y: 0,
    transition: { delay: i * 0.15, duration: 0.5, ease: "easeOut" as const },
  }),
};

const steps = [
  { num: "1", icon: Gamepad2, title: "اختر لعبتك", desc: "تصفح قائمة الألعاب المدعومة واختر اللعبة", color: "from-blue-500 to-cyan-500" },
  { num: "2", icon: Star, title: "حدد الخدمة", desc: "تعزيز، شحن، تدريب، أو أي خدمة أخرى", color: "from-primary to-accent" },
  { num: "3", icon: Coins, title: "ادفع واستلم", desc: "ادفع بطريقتك المفضلة واستلم فوراً!", color: "from-green-500 to-emerald-500" },
];

const HowItWorks = () => (
  <section className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 py-16 md:py-20">
    <motion.div
      initial={{ opacity: 0 }}
      whileInView={{ opacity: 1 }}
      viewport={{ once: true }}
      className="text-center mb-12"
    >
      <h2 className="font-display text-3xl md:text-5xl font-bold mb-3">
        كيف <span className="text-primary text-glow">تطلب</span>؟
      </h2>
      <p className="text-muted-foreground text-sm sm:text-base">
        ثلاث خطوات بسيطة فقط — بدون تعقيد
      </p>
    </motion.div>

    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative">
      {/* Connector line - desktop only */}
      <div className="hidden md:block absolute top-12 left-[20%] right-[20%] h-0.5 bg-gradient-to-r from-primary/30 via-primary/50 to-primary/30" />

      {steps.map((s, i) => (
        <motion.div
          key={s.num}
          custom={i}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          variants={fadeUp}
          className="text-center relative group"
        >
          <div className={`mx-auto mb-4 relative flex h-20 w-20 sm:h-24 sm:w-24 items-center justify-center rounded-2xl bg-gradient-to-br ${s.color} shadow-lg group-hover:scale-110 transition-transform duration-300`}>
            <span className="font-display text-3xl sm:text-4xl font-bold text-white">
              {s.num}
            </span>
            {/* Completion check for visual flair */}
            <div className="absolute -top-1 -right-1 h-6 w-6 rounded-full bg-background flex items-center justify-center">
              <CheckCircle className="h-5 w-5 text-green-500" />
            </div>
          </div>
          <s.icon className="h-5 w-5 text-primary mx-auto mb-2" />
          <h3 className="font-display text-lg sm:text-xl font-bold mb-1">{s.title}</h3>
          <p className="text-muted-foreground text-xs sm:text-sm max-w-[200px] mx-auto">{s.desc}</p>
        </motion.div>
      ))}
    </div>
  </section>
);

export default HowItWorks;
