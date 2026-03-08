import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import BoosterLayout from "@/components/BoosterLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { motion } from "framer-motion";
import { Trophy, Star, Flame, Target, Award, Loader2 } from "lucide-react";

const badgeLabels: Record<string, { label: string; color: string }> = {
  bronze: { label: "برونزي", color: "bg-orange-600/20 text-orange-400" },
  silver: { label: "فضي", color: "bg-gray-400/20 text-gray-300" },
  gold: { label: "ذهبي", color: "bg-yellow-500/20 text-yellow-400" },
  diamond: { label: "ماسي", color: "bg-cyan-400/20 text-cyan-300" },
};

const BoosterAchievements = () => {
  const [gamification, setGamification] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      const { data } = await supabase
        .from("booster_gamification")
        .select("*, bot_users(username, first_name)")
        .order("xp", { ascending: false })
        .limit(20);
      setGamification(data || []);
      setLoading(false);
    };
    fetch();
  }, []);

  if (loading) {
    return (
      <BoosterLayout>
        <div className="flex items-center justify-center min-h-[60vh]">
          <Loader2 className="h-10 w-10 animate-spin text-primary" />
        </div>
      </BoosterLayout>
    );
  }

  return (
    <BoosterLayout>
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-3xl font-bold flex items-center gap-2">
            <Trophy className="h-7 w-7 text-primary" />
            الإنجازات والتصنيف
          </h1>
          <p className="text-muted-foreground">تتبع مستواك ونقاط الخبرة</p>
        </div>

        {gamification.length === 0 ? (
          <Card className="glass-card">
            <CardContent className="text-center py-12 text-muted-foreground">
              <Award className="h-12 w-12 mx-auto mb-3 opacity-30" />
              <p>لا توجد بيانات إنجازات بعد</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {gamification.map((g, i) => {
              const badge = badgeLabels[g.badge] || badgeLabels.bronze;
              const xpForNext = g.level * 500;
              const progress = Math.min((g.xp / xpForNext) * 100, 100);
              return (
                <motion.div
                  key={g.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                >
                  <Card className="glass-card border-glow">
                    <CardContent className="p-5">
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 font-display font-bold text-primary">
                            {i + 1}
                          </div>
                          <div>
                            <p className="font-medium">{g.bot_users?.username || g.bot_users?.first_name || "معزز"}</p>
                            <div className="flex items-center gap-2 mt-0.5">
                              <Badge className={badge.color}>{badge.label}</Badge>
                              <span className="text-xs text-muted-foreground">المستوى {g.level}</span>
                            </div>
                          </div>
                        </div>
                        <div className="text-left">
                          <p className="font-display font-bold text-gaming-green">${g.total_earnings}</p>
                          <p className="text-xs text-muted-foreground">{g.total_orders_completed} طلب</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <Star className="h-4 w-4 text-yellow-400" />
                        <Progress value={progress} className="flex-1 h-2" />
                        <span className="text-xs text-muted-foreground font-display">{g.xp}/{xpForNext} XP</span>
                      </div>
                      <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1"><Flame className="h-3 w-3 text-orange-400" />{g.streak_days} يوم متتالي</span>
                        <span className="flex items-center gap-1"><Target className="h-3 w-3 text-blue-400" />{g.monthly_xp} XP شهري</span>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </BoosterLayout>
  );
};

export default BoosterAchievements;
