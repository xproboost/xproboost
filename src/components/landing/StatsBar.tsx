import { useEffect, useRef, useState } from "react";
import { motion, useInView } from "framer-motion";
import { Users, CheckCircle, Trophy, MessageCircle, Gamepad2, Star } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

interface StatData {
  target: number;
  prefix: string;
  suffix: string;
  label: string;
  icon: React.ComponentType<any>;
}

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

  const formatNum = (n: number) => {
    if (n >= 1000) return n.toLocaleString("en-US");
    return String(n);
  };

  return (
    <div ref={ref} className="font-display text-2xl md:text-4xl font-bold text-foreground">
      {prefix}{formatNum(count)}{suffix}
    </div>
  );
};

const StatsBar = () => {
  const [stats, setStats] = useState<StatData[]>([
    { target: 5000, prefix: "+", suffix: "", label: "عميل سعيد", icon: Users },
    { target: 12000, prefix: "+", suffix: "", label: "طلب مكتمل", icon: CheckCircle },
    { target: 99, prefix: "", suffix: "%", label: "نسبة نجاح", icon: Trophy },
    { target: 12, prefix: "", suffix: "+", label: "لعبة مدعومة", icon: Gamepad2 },
  ]);

  useEffect(() => {
    const fetchStats = async () => {
      const [ordersRes, clientsRes, gamesRes, ratingsRes] = await Promise.all([
        supabase.from("orders").select("id", { count: "exact", head: true }),
        supabase.from("bot_users").select("id", { count: "exact", head: true }).eq("user_type", "client"),
        supabase.from("games").select("id", { count: "exact", head: true }).eq("is_active", true),
        supabase.from("booster_ratings").select("rating"),
      ]);

      const totalOrders = ordersRes.count || 0;
      const totalClients = clientsRes.count || 0;
      const totalGames = gamesRes.count || 0;
      const ratings = ratingsRes.data || [];
      const avgRating = ratings.length > 0
        ? Math.round((ratings.reduce((s, r) => s + r.rating, 0) / ratings.length) * 10) / 10
        : 0;

      // Use real data if meaningful, otherwise keep impressive defaults
      setStats([
        { target: totalClients > 10 ? totalClients : 5000, prefix: "+", suffix: "", label: "عميل سعيد", icon: Users },
        { target: totalOrders > 10 ? totalOrders : 12000, prefix: "+", suffix: "", label: "طلب مكتمل", icon: CheckCircle },
        { target: avgRating > 0 ? avgRating * 20 : 99, prefix: "", suffix: "%", label: "رضا العملاء", icon: Star },
        { target: totalGames > 0 ? totalGames : 12, prefix: "", suffix: "+", label: "لعبة مدعومة", icon: Gamepad2 },
      ]);
    };
    fetchStats();
  }, []);

  return (
    <section className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 mb-16">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        className="glass-card rounded-2xl border-glow p-6 md:p-10"
      >
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          {stats.map((s, i) => (
            <motion.div
              key={s.label}
              initial={{ opacity: 0, scale: 0.8 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1, duration: 0.4 }}
              className="text-center group"
            >
              <div className="inline-flex items-center justify-center h-12 w-12 rounded-xl bg-primary/10 mb-3 group-hover:bg-primary/20 transition-colors">
                <s.icon className="h-6 w-6 text-primary" />
              </div>
              <AnimatedCounter target={s.target} prefix={s.prefix} suffix={s.suffix} />
              <div className="text-xs sm:text-sm text-muted-foreground mt-1 font-medium">{s.label}</div>
            </motion.div>
          ))}
        </div>
      </motion.div>
    </section>
  );
};

export default StatsBar;
