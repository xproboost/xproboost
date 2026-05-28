import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Star, Trophy, Zap, Award, Shield } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

interface TopBooster {
  id: string;
  name: string;
  username: string | null;
  completedOrders: number;
  avgRating: number;
  totalRatings: number;
  badge: string;
  level: number;
}

const badgeColors: Record<string, string> = {
  bronze: "from-amber-700 to-amber-500",
  silver: "from-gray-400 to-gray-300",
  gold: "from-yellow-500 to-yellow-300",
  platinum: "from-cyan-400 to-blue-300",
  diamond: "from-purple-400 to-pink-300",
};

const badgeLabels: Record<string, string> = {
  bronze: "برونزي", silver: "فضي", gold: "ذهبي", platinum: "بلاتيني", diamond: "ماسي",
};

const TopBoosters = () => {
  const [boosters, setBoosters] = useState<TopBooster[]>([]);

  useEffect(() => {
    const fetch = async () => {
      const { data, error } = await supabase.rpc("get_top_boosters_public", { _limit: 6 });
      if (error || !data) return;
      const result: TopBooster[] = (data as any[]).map((b) => ({
        id: b.id,
        name: b.display_name || "معزز",
        username: null,
        completedOrders: Number(b.completed_orders ?? 0),
        avgRating: Number(b.avg_rating ?? 0),
        totalRatings: Number(b.total_ratings ?? 0),
        badge: b.badge || "bronze",
        level: Number(b.level ?? 1),
      }));
      setBoosters(result);
    };
    fetch();
  }, []);


  // Placeholders if no real data
  const placeholders: TopBooster[] = [
    { id: "1", name: "أحمد", username: "ahmad_pro", completedOrders: 156, avgRating: 4.9, totalRatings: 89, badge: "diamond", level: 15 },
    { id: "2", name: "خالد", username: "khalid_boost", completedOrders: 120, avgRating: 4.8, totalRatings: 65, badge: "platinum", level: 12 },
    { id: "3", name: "يوسف", username: "youssef_ml", completedOrders: 98, avgRating: 4.7, totalRatings: 52, badge: "gold", level: 10 },
    { id: "4", name: "عمر", username: "omar_bs", completedOrders: 75, avgRating: 4.6, totalRatings: 40, badge: "gold", level: 8 },
  ];

  const display = boosters.length > 0 && boosters.some(b => b.completedOrders > 0 || b.totalRatings > 0)
    ? boosters : placeholders;

  return (
    <section className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 py-16">
      <motion.div initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} className="text-center mb-10">
        <h2 className="font-display text-3xl md:text-5xl font-bold mb-3">
          أفضل <span className="text-primary text-glow">المعززين</span>
        </h2>
        <p className="text-muted-foreground text-sm sm:text-base max-w-xl mx-auto">
          معززون محترفون موثقون — اختر الأفضل لطلبك
        </p>
      </motion.div>

      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {display.map((b, i) => (
          <motion.div
            key={b.id}
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.1, duration: 0.5 }}
            whileHover={{ y: -6, transition: { duration: 0.2 } }}
            className="glass-card rounded-2xl p-4 sm:p-5 border-glow text-center relative overflow-hidden group"
          >
            {/* Rank badge for top 3 */}
            {i < 3 && (
              <div className={`absolute top-2 right-2 h-7 w-7 rounded-full flex items-center justify-center text-xs font-bold ${
                i === 0 ? "bg-yellow-500/20 text-yellow-400" : i === 1 ? "bg-gray-400/20 text-gray-300" : "bg-amber-600/20 text-amber-500"
              }`}>
                #{i + 1}
              </div>
            )}

            {/* Avatar */}
            <div className={`mx-auto h-14 w-14 sm:h-16 sm:w-16 rounded-full bg-gradient-to-br ${badgeColors[b.badge] || badgeColors.bronze} flex items-center justify-center mb-3 shadow-lg`}>
              <span className="text-lg sm:text-xl font-bold text-white">{b.name.charAt(0)}</span>
            </div>

            {/* Name & badge */}
            <h3 className="font-display font-bold text-foreground text-sm sm:text-base mb-1 truncate">{b.name}</h3>
            <div className={`inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-gradient-to-r ${badgeColors[b.badge] || badgeColors.bronze} text-white font-bold mb-3`}>
              <Award className="h-3 w-3" />
              {badgeLabels[b.badge] || "برونزي"} • Lv.{b.level}
            </div>

            {/* Stats */}
            <div className="space-y-2">
              <div className="flex items-center justify-center gap-1">
                {Array.from({ length: 5 }).map((_, si) => (
                  <Star key={si} className={`h-3 w-3 ${si < Math.round(b.avgRating) ? "fill-yellow-400 text-yellow-400" : "text-muted-foreground/30"}`} />
                ))}
                <span className="text-xs font-bold text-foreground mr-1">{b.avgRating || "—"}</span>
              </div>
              <div className="flex items-center justify-center gap-3 text-[10px] sm:text-xs text-muted-foreground">
                <span className="flex items-center gap-1">
                  <Trophy className="h-3 w-3 text-primary" />
                  {b.completedOrders} طلب
                </span>
                <span className="flex items-center gap-1">
                  <Shield className="h-3 w-3 text-green-500" />
                  موثق
                </span>
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </section>
  );
};

export default TopBoosters;
