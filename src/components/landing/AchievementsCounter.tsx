import { useEffect, useRef, useState } from "react";
import { motion, useInView } from "framer-motion";
import { Trophy, Users, Zap, Star, Shield, Clock } from "lucide-react";
import achievementsBg from "@/assets/sections/achievements-bg.jpg";

const stats = [
  { icon: Trophy, value: 48500, suffix: "+", label: "طلب مكتمل", color: "text-yellow-400" },
  { icon: Users, value: 15200, suffix: "+", label: "لاعب سعيد", color: "text-primary" },
  { icon: Zap, value: 98, suffix: "%", label: "معدل التسليم في الوقت", color: "text-green-400" },
  { icon: Star, value: 4.9, suffix: "/5", label: "تقييم العملاء", color: "text-yellow-400", decimal: 1 },
  { icon: Shield, value: 100, suffix: "%", label: "حسابات آمنة", color: "text-primary" },
  { icon: Clock, value: 24, suffix: "/7", label: "دعم فوري", color: "text-blue-400" },
];

const Counter = ({ target, decimal = 0, suffix }: { target: number; decimal?: number; suffix: string }) => {
  const [val, setVal] = useState(0);
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });

  useEffect(() => {
    if (!inView) return;
    const duration = 1800;
    const start = performance.now();
    let raf: number;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setVal(target * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, target]);

  return (
    <span ref={ref}>
      {val.toLocaleString("en-US", { maximumFractionDigits: decimal, minimumFractionDigits: decimal })}
      {suffix}
    </span>
  );
};

const AchievementsCounter = () => {
  return (
    <section className="relative py-16 sm:py-24 overflow-hidden">
      <div className="absolute inset-0 -z-10">
        <img src={achievementsBg} alt="" className="w-full h-full object-cover opacity-30" loading="lazy" width={1920} height={800} />
        <div className="absolute inset-0 bg-gradient-to-b from-background via-background/70 to-background" />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 relative">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="text-center mb-12"
        >
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 border border-primary/25 text-primary text-xs font-display font-bold mb-4">
            <Trophy className="h-3.5 w-3.5" /> أرقامنا تتحدث
          </div>
          <h2 className="font-display text-3xl sm:text-5xl font-bold">
            إنجازات <span className="text-primary drop-shadow-[0_0_20px_hsl(var(--primary)/0.5)]">تصنع الفرق</span>
          </h2>
        </motion.div>

        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 sm:gap-6">
          {stats.map((s, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.08, duration: 0.5 }}
              whileHover={{ y: -6 }}
              className="group relative p-6 rounded-2xl bg-card/60 border border-white/10 backdrop-blur-md hover:border-primary/40 transition-all overflow-hidden"
            >
              <div className="absolute -top-20 -right-20 h-40 w-40 rounded-full bg-primary/10 blur-3xl group-hover:bg-primary/20 transition-colors" />
              <s.icon className={`h-8 w-8 sm:h-10 sm:w-10 mb-3 ${s.color} drop-shadow-[0_0_12px_currentColor]`} />
              <div className="font-display text-2xl sm:text-4xl font-bold text-foreground mb-1">
                <Counter target={s.value} decimal={s.decimal} suffix={s.suffix} />
              </div>
              <div className="text-xs sm:text-sm text-muted-foreground">{s.label}</div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default AchievementsCounter;
