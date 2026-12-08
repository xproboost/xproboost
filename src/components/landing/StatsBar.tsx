import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Users, CheckCircle, Star, Gamepad2 } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

interface StatData {
  value: number;
  suffix: string;
  label: string;
  icon: LucideIcon;
}

const StatsBar = () => {
  const [stats, setStats] = useState<StatData[]>([]);

  useEffect(() => {
    let active = true;
    const fetchStats = async () => {
      const { data, error } = await supabase.rpc("get_landing_stats");
      if (!active || error || !data) return;
      const values = data as Record<string, number>;
      const clients = Number(values.total_clients ?? 0);
      const orders = Number(values.total_orders ?? 0);
      const games = Number(values.total_games ?? 0);
      const rating = Number(values.avg_rating ?? 0);
      const actual: StatData[] = [];
      if (clients > 0) actual.push({ value: clients, suffix: "+", label: "عميل", icon: Users });
      if (orders > 0) actual.push({ value: orders, suffix: "+", label: "طلب مسجل", icon: CheckCircle });
      if (rating > 0) actual.push({ value: rating, suffix: " / 5", label: "متوسط التقييم", icon: Star });
      if (games > 0) actual.push({ value: games, suffix: "", label: "لعبة متاحة", icon: Gamepad2 });
      setStats(actual);
    };
    fetchStats();
    return () => { active = false; };
  }, []);

  if (stats.length === 0) return null;

  return (
    <section className="relative z-10 mx-auto mb-16 max-w-6xl px-4 sm:px-6" aria-label="إحصاءات المنصة">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        className="glass-card rounded-2xl border-glow p-6 md:p-9"
      >
        <div className={`grid grid-cols-2 gap-6 ${stats.length >= 3 ? "md:grid-cols-4" : "md:grid-cols-2"}`}>
          {stats.map((stat, index) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: index * 0.08 }}
              className="text-center"
            >
              <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10">
                <stat.icon className="h-5 w-5 text-primary" />
              </div>
              <div className="font-display text-2xl font-bold text-foreground md:text-3xl" dir="ltr">
                {stat.value.toLocaleString("en-US")}{stat.suffix}
              </div>
              <div className="mt-1 text-xs font-medium text-muted-foreground sm:text-sm">{stat.label}</div>
            </motion.div>
          ))}
        </div>
      </motion.div>
    </section>
  );
};

export default StatsBar;
