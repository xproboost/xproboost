import { motion } from "framer-motion";
import { Users, CheckCircle, Trophy, MessageCircle } from "lucide-react";

const fadeUp = {
  hidden: { opacity: 0, y: 30 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.1, duration: 0.5, ease: "easeOut" as const },
  }),
};

const stats = [
  { value: "+5,000", label: "عميل سعيد", icon: Users },
  { value: "+12,000", label: "طلب مكتمل", icon: CheckCircle },
  { value: "99%", label: "نسبة نجاح", icon: Trophy },
  { value: "24/7", label: "دعم متواصل", icon: MessageCircle },
];

const StatsBar = () => (
  <section className="relative z-10 max-w-6xl mx-auto px-6 mb-16">
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      className="glass-card rounded-2xl border-glow p-5 md:p-8"
    >
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {stats.map((s, i) => (
          <motion.div
            key={s.label}
            custom={i}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={fadeUp}
            className="text-center"
          >
            <s.icon className="h-5 w-5 text-primary mx-auto mb-1.5" />
            <div className="font-display text-xl md:text-3xl font-bold text-foreground">
              {s.value}
            </div>
            <div className="text-xs text-muted-foreground mt-0.5">
              {s.label}
            </div>
          </motion.div>
        ))}
      </div>
    </motion.div>
  </section>
);

export default StatsBar;
