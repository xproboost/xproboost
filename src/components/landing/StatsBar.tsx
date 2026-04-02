import { useEffect, useRef, useState } from "react";
import { motion, useInView } from "framer-motion";
import { Users, CheckCircle, Trophy, MessageCircle } from "lucide-react";

const stats = [
  { target: 5000, prefix: "+", suffix: "", label: "عميل سعيد", icon: Users },
  { target: 12000, prefix: "+", suffix: "", label: "طلب مكتمل", icon: CheckCircle },
  { target: 99, prefix: "", suffix: "%", label: "نسبة نجاح", icon: Trophy },
  { target: 24, prefix: "", suffix: "/7", label: "دعم متواصل", icon: MessageCircle },
];

const formatNum = (n: number) => {
  if (n >= 1000) return (n / 1000).toFixed(n % 1000 === 0 ? 0 : 0) + "," + String(n % 1000).padStart(3, "0");
  return n.toLocaleString("en-US");
};

const AnimatedCounter = ({ target, prefix, suffix, duration = 2 }: { target: number; prefix: string; suffix: string; duration?: number }) => {
  const [count, setCount] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-50px" });

  useEffect(() => {
    if (!isInView) return;
    const steps = 60;
    const increment = target / steps;
    let current = 0;
    const timer = setInterval(() => {
      current += increment;
      if (current >= target) {
        setCount(target);
        clearInterval(timer);
      } else {
        setCount(Math.floor(current));
      }
    }, (duration * 1000) / steps);
    return () => clearInterval(timer);
  }, [isInView, target, duration]);

  return (
    <div ref={ref} className="font-display text-xl md:text-3xl font-bold text-foreground">
      {prefix}{count >= 1000 ? formatNum(count) : count}{suffix}
    </div>
  );
};

const StatsBar = () => (
  <section className="relative z-10 max-w-6xl mx-auto px-6 mb-16">
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      className="glass-card rounded-2xl border-glow p-5 md:p-8"
    >
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {stats.map((s) => (
          <div key={s.label} className="text-center">
            <s.icon className="h-5 w-5 text-primary mx-auto mb-1.5" />
            <AnimatedCounter target={s.target} prefix={s.prefix} suffix={s.suffix} />
            <div className="text-xs text-muted-foreground mt-0.5">{s.label}</div>
          </div>
        ))}
      </div>
    </motion.div>
  </section>
);

export default StatsBar;
