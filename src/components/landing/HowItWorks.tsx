import { motion } from "framer-motion";
import { Gamepad2, Star, Coins, ArrowLeft } from "lucide-react";

const fadeUp = {
  hidden: { opacity: 0, y: 30 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.1, duration: 0.5, ease: "easeOut" as const },
  }),
};

const steps = [
  { num: "1", icon: Gamepad2, title: "اختر لعبتك", desc: "تصفح قائمة الألعاب المدعومة" },
  { num: "2", icon: Star, title: "حدد الخدمة", desc: "تعزيز، شحن، تدريب، والمزيد" },
  { num: "3", icon: Coins, title: "ادفع واستلم", desc: "ادفع بطريقتك المفضلة واستلم!" },
];

const HowItWorks = () => (
  <section className="relative z-10 max-w-5xl mx-auto px-6 py-16">
    <motion.h2
      initial={{ opacity: 0 }}
      whileInView={{ opacity: 1 }}
      viewport={{ once: true }}
      className="font-display text-3xl md:text-5xl font-bold text-center mb-10"
    >
      كيف <span className="text-primary text-glow">تطلب</span>؟
    </motion.h2>
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {steps.map((s, i) => (
        <motion.div
          key={s.num}
          custom={i}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          variants={fadeUp}
          className="text-center relative"
        >
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-primary/30 bg-primary/5 animate-glow-pulse">
            <span className="font-display text-2xl font-bold text-primary">
              {s.num}
            </span>
          </div>
          <s.icon className="h-5 w-5 text-primary mx-auto mb-2" />
          <h3 className="font-display text-lg font-bold mb-1">{s.title}</h3>
          <p className="text-muted-foreground text-sm">{s.desc}</p>
          {i < 2 && (
            <div className="hidden md:block absolute left-0 top-8 -translate-x-full">
              <ArrowLeft className="h-5 w-5 text-primary/30" />
            </div>
          )}
        </motion.div>
      ))}
    </div>
  </section>
);

export default HowItWorks;
