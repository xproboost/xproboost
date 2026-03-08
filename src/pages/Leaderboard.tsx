import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Crown, Star, Medal, Trophy, TrendingUp, Users, Award } from "lucide-react";
import { motion } from "framer-motion";

interface BoosterRank {
  bot_user_id: string;
  first_name: string | null;
  username: string | null;
  total_completed: number;
  avg_rating: number;
  rating_count: number;
  total_earnings: number;
  xp: number;
  badge: string;
  level: number;
  score: number;
}

const badgeConfig: Record<string, { label: string; color: string }> = {
  bronze: { label: "برونزي", color: "bg-amber-700/20 text-amber-500 border-amber-700/40" },
  silver: { label: "فضي", color: "bg-gray-400/20 text-gray-300 border-gray-400/40" },
  gold: { label: "ذهبي", color: "bg-yellow-500/20 text-yellow-400 border-yellow-500/40" },
  elite: { label: "إيليت", color: "bg-primary/20 text-primary border-primary/40" },
  diamond: { label: "ماسي", color: "bg-cyan-400/20 text-cyan-300 border-cyan-400/40" },
};

const podiumGradients = [
  "from-yellow-500/20 via-yellow-600/10 to-transparent border-yellow-500/40",
  "from-gray-400/15 via-gray-500/5 to-transparent border-gray-400/30",
  "from-amber-700/15 via-amber-800/5 to-transparent border-amber-700/30",
];

const podiumIcons = [Crown, Medal, Award];
const podiumSizes = ["h-28 w-28", "h-22 w-22", "h-22 w-22"];

function renderStars(rating: number) {
  const full = Math.floor(rating);
  const half = rating - full >= 0.5;
  const stars: JSX.Element[] = [];
  for (let i = 0; i < 5; i++) {
    if (i < full) {
      stars.push(<Star key={i} className="h-3.5 w-3.5 fill-yellow-400 text-yellow-400" />);
    } else if (i === full && half) {
      stars.push(<Star key={i} className="h-3.5 w-3.5 fill-yellow-400/50 text-yellow-400" />);
    } else {
      stars.push(<Star key={i} className="h-3.5 w-3.5 text-muted-foreground/30" />);
    }
  }
  return stars;
}

const Leaderboard = () => {
  const [boosters, setBoosters] = useState<BoosterRank[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);

    // Fetch gamification data with user info
    const { data: gamData } = await supabase
      .from("booster_gamification")
      .select("bot_user_id, xp, level, badge, total_orders_completed, total_earnings, bot_users(first_name, username)");

    // Fetch all ratings
    const { data: ratings } = await supabase
      .from("booster_ratings")
      .select("booster_bot_user_id, rating");

    // Build rating map: booster_id -> { sum, count }
    const ratingMap: Record<string, { sum: number; count: number }> = {};
    (ratings || []).forEach((r) => {
      if (!ratingMap[r.booster_bot_user_id]) ratingMap[r.booster_bot_user_id] = { sum: 0, count: 0 };
      ratingMap[r.booster_bot_user_id].sum += r.rating;
      ratingMap[r.booster_bot_user_id].count++;
    });

    // Merge and score
    const merged: BoosterRank[] = (gamData || []).map((g: any) => {
      const rm = ratingMap[g.bot_user_id] || { sum: 0, count: 0 };
      const avgRating = rm.count > 0 ? rm.sum / rm.count : 0;
      // Score: avg_rating * 20 + completed_orders * 2 (weighted formula)
      const score = avgRating * 20 + g.total_orders_completed * 2;
      return {
        bot_user_id: g.bot_user_id,
        first_name: g.bot_users?.first_name || null,
        username: g.bot_users?.username || null,
        total_completed: g.total_orders_completed || 0,
        avg_rating: avgRating,
        rating_count: rm.count,
        total_earnings: Number(g.total_earnings) || 0,
        xp: g.xp || 0,
        badge: g.badge || "bronze",
        level: g.level || 1,
        score,
      };
    });

    merged.sort((a, b) => b.score - a.score);
    setBoosters(merged);
    setLoading(false);
  };

  const topThree = boosters.slice(0, 3);
  const rest = boosters.slice(3);

  const totalRatings = boosters.reduce((s, b) => s + b.rating_count, 0);
  const avgAll = totalRatings > 0
    ? boosters.reduce((s, b) => s + b.avg_rating * b.rating_count, 0) / totalRatings
    : 0;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div>
          <h1 className="font-display text-3xl font-bold flex items-center gap-3">
            <Crown className="h-8 w-8 text-yellow-400 drop-shadow-[0_0_8px_rgba(250,204,21,0.5)]" />
            ترتيب المعززين
          </h1>
          <p className="text-muted-foreground mt-1">حسب متوسط التقييم وعدد الطلبات المكتملة</p>
        </div>

        {/* Stats */}
        <div className="grid gap-4 md:grid-cols-4">
          {[
            { label: "إجمالي المعززين", value: boosters.length, icon: Users, color: "text-primary" },
            { label: "إجمالي التقييمات", value: totalRatings, icon: Star, color: "text-yellow-400" },
            { label: "متوسط التقييم العام", value: avgAll.toFixed(1), icon: TrendingUp, color: "text-gaming-green" },
            { label: "أعلى نقاط", value: boosters[0]?.score.toFixed(0) || "0", icon: Trophy, color: "text-gaming-orange" },
          ].map((stat, i) => (
            <motion.div key={stat.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}>
              <Card className="border-border/50 bg-card/80">
                <CardContent className="flex items-center gap-4 p-5">
                  <div className={`flex h-11 w-11 items-center justify-center rounded-xl bg-secondary ${stat.color}`}>
                    <stat.icon className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">{stat.label}</p>
                    <p className="font-display text-2xl font-bold">{stat.value}</p>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>

        {/* Podium - Top 3 */}
        {!loading && topThree.length > 0 && (
          <div className="grid gap-4 md:grid-cols-3">
            {topThree.map((b, i) => {
              const bc = badgeConfig[b.badge] || badgeConfig.bronze;
              const PodiumIcon = podiumIcons[i];
              return (
                <motion.div
                  key={b.bot_user_id}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.3 + i * 0.15, type: "spring", stiffness: 200 }}
                >
                  <Card className={`border bg-gradient-to-b ${podiumGradients[i]} relative overflow-hidden`}>
                    {i === 0 && (
                      <div className="absolute inset-0 bg-gradient-to-b from-yellow-500/5 to-transparent pointer-events-none" />
                    )}
                    <CardContent className="p-6 text-center space-y-4 relative">
                      <div className="flex justify-center">
                        <div className={`${i === 0 ? "h-20 w-20" : "h-16 w-16"} rounded-full bg-gradient-to-br from-secondary to-muted flex items-center justify-center border-2 ${bc.color} relative`}>
                          <PodiumIcon className={`${i === 0 ? "h-10 w-10" : "h-7 w-7"} ${i === 0 ? "text-yellow-400" : i === 1 ? "text-gray-300" : "text-amber-600"}`} />
                          <div className={`absolute -top-2 -right-2 ${i === 0 ? "h-8 w-8 text-lg" : "h-7 w-7 text-sm"} rounded-full bg-background border border-border flex items-center justify-center font-display font-bold`}>
                            {i + 1}
                          </div>
                        </div>
                      </div>

                      <div>
                        <h3 className="font-display text-xl font-bold truncate">
                          {b.first_name || b.username || "معزز"}
                        </h3>
                        <Badge className={`${bc.color} border mt-1`} variant="secondary">{bc.label}</Badge>
                      </div>

                      {/* Rating */}
                      <div className="flex items-center justify-center gap-1">
                        {renderStars(b.avg_rating)}
                        <span className="text-sm font-bold mr-1">{b.avg_rating.toFixed(1)}</span>
                        <span className="text-xs text-muted-foreground">({b.rating_count})</span>
                      </div>

                      {/* Stats Grid */}
                      <div className="grid grid-cols-3 gap-2 text-sm">
                        <div className="rounded-lg bg-secondary/50 p-2">
                          <p className="text-xs text-muted-foreground">طلبات</p>
                          <p className="font-bold">{b.total_completed}</p>
                        </div>
                        <div className="rounded-lg bg-secondary/50 p-2">
                          <p className="text-xs text-muted-foreground">أرباح</p>
                          <p className="font-bold">{b.total_earnings > 0 ? `$${b.total_earnings.toFixed(0)}` : "0"}</p>
                        </div>
                        <div className="rounded-lg bg-secondary/50 p-2">
                          <p className="text-xs text-muted-foreground">النقاط</p>
                          <p className="font-bold text-primary">{b.score.toFixed(0)}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        )}

        {/* Full List */}
        <Card className="border-border/50 bg-card/80">
          <CardHeader>
            <CardTitle className="font-display text-xl flex items-center gap-2">
              <Trophy className="h-5 w-5 text-primary" />
              الترتيب الكامل
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex justify-center py-12">
                <div className="h-10 w-10 animate-spin rounded-full border-2 border-primary border-t-transparent" />
              </div>
            ) : boosters.length === 0 ? (
              <div className="text-center py-12 space-y-2">
                <Crown className="h-12 w-12 mx-auto text-muted-foreground/30" />
                <p className="text-muted-foreground">لا يوجد معززين بعد</p>
              </div>
            ) : (
              <div className="space-y-2">
                {boosters.map((b, i) => {
                  const bc = badgeConfig[b.badge] || badgeConfig.bronze;
                  return (
                    <motion.div
                      key={b.bot_user_id}
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: Math.min(i * 0.04, 0.8) }}
                      className={`flex items-center gap-4 rounded-lg p-4 transition-colors hover:bg-secondary/60 ${i < 3 ? "bg-secondary/50" : "bg-secondary/30"}`}
                    >
                      {/* Rank */}
                      <span className={`font-display text-lg font-bold w-8 text-center ${i === 0 ? "text-yellow-400" : i === 1 ? "text-gray-300" : i === 2 ? "text-amber-600" : "text-muted-foreground"}`}>
                        #{i + 1}
                      </span>

                      {/* Badge Icon */}
                      <div className={`h-10 w-10 rounded-full flex items-center justify-center border ${bc.color}`}>
                        {i < 3 ? (
                          (() => { const I = podiumIcons[i]; return <I className="h-5 w-5" />; })()
                        ) : (
                          <Medal className="h-5 w-5" />
                        )}
                      </div>

                      {/* Name & Badge */}
                      <div className="flex-1 min-w-0">
                        <p className="font-medium truncate">{b.first_name || b.username || "معزز"}</p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <Badge className={`${bc.color} border text-[10px] py-0`} variant="secondary">{bc.label}</Badge>
                          <span className="text-xs text-muted-foreground">مستوى {b.level}</span>
                        </div>
                      </div>

                      {/* Rating */}
                      <div className="hidden md:flex items-center gap-1 min-w-[130px]">
                        {renderStars(b.avg_rating)}
                        <span className="text-xs font-bold mr-1">{b.avg_rating.toFixed(1)}</span>
                        <span className="text-[10px] text-muted-foreground">({b.rating_count})</span>
                      </div>

                      {/* Completed Orders */}
                      <div className="text-center min-w-[50px]">
                        <p className="text-[10px] text-muted-foreground">طلبات</p>
                        <p className="font-bold text-sm">{b.total_completed}</p>
                      </div>

                      {/* Score */}
                      <div className="text-center min-w-[60px]">
                        <p className="text-[10px] text-muted-foreground">النقاط</p>
                        <p className="font-bold text-sm text-primary">{b.score.toFixed(0)}</p>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default Leaderboard;
