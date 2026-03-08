import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import { Trophy, Star, Flame, Medal, TrendingUp, Zap } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { useCurrency } from "@/hooks/useCurrency";

const badgeConfig: Record<string, { label: string; color: string; icon: typeof Trophy; minXp: number }> = {
  bronze: { label: "برونزي", color: "bg-amber-700/20 text-amber-500 border-amber-700/40", icon: Medal, minXp: 0 },
  silver: { label: "فضي", color: "bg-gray-400/20 text-gray-300 border-gray-400/40", icon: Medal, minXp: 500 },
  gold: { label: "ذهبي", color: "bg-yellow-500/20 text-yellow-400 border-yellow-500/40", icon: Trophy, minXp: 1500 },
  elite: { label: "إيليت", color: "bg-primary/20 text-primary border-primary/40", icon: Star, minXp: 5000 },
  diamond: { label: "ماسي", color: "bg-cyan-400/20 text-cyan-300 border-cyan-400/40", icon: Star, minXp: 10000 },
};

const levelThresholds = [0, 100, 300, 600, 1000, 1500, 2200, 3000, 4000, 5500, 7500, 10000];

function getBadgeForXp(xp: number): string {
  if (xp >= 10000) return "diamond";
  if (xp >= 5000) return "elite";
  if (xp >= 1500) return "gold";
  if (xp >= 500) return "silver";
  return "bronze";
}

function getLevelForXp(xp: number): number {
  for (let i = levelThresholds.length - 1; i >= 0; i--) {
    if (xp >= levelThresholds[i]) return i + 1;
  }
  return 1;
}

function getXpProgress(xp: number): number {
  const level = getLevelForXp(xp);
  const currentThreshold = levelThresholds[level - 1] || 0;
  const nextThreshold = levelThresholds[level] || levelThresholds[levelThresholds.length - 1];
  if (nextThreshold === currentThreshold) return 100;
  return Math.min(100, ((xp - currentThreshold) / (nextThreshold - currentThreshold)) * 100);
}

const Gamification = () => {
  const { format } = useCurrency();
  const [boosters, setBoosters] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("booster_gamification")
      .select("*, bot_users(username, first_name, last_name, telegram_id)")
      .order("xp", { ascending: false });
    setBoosters(data || []);
    setLoading(false);
  };

  useEffect(() => {
    fetchData();

    const channel = supabase
      .channel("gamification-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "booster_gamification" }, () => fetchData())
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  const recalculate = async () => {
    // Recalculate XP for all boosters based on completed orders
    const { data: users } = await supabase.from("bot_users").select("id");
    if (!users) return;

    for (const user of users) {
      const { data: orders } = await supabase
        .from("orders")
        .select("final_price, status")
        .eq("bot_user_id", user.id)
        .eq("status", "completed");

      const completedOrders = orders || [];
      const totalEarnings = completedOrders.reduce((s, o) => s + Number(o.final_price || 0), 0);
      const xp = completedOrders.length * 50 + Math.floor(totalEarnings / 10);
      const badge = getBadgeForXp(xp);
      const level = getLevelForXp(xp);

      await supabase.from("booster_gamification").upsert({
        bot_user_id: user.id,
        xp,
        level,
        badge,
        total_orders_completed: completedOrders.length,
        total_earnings: totalEarnings,
      }, { onConflict: "bot_user_id" });
    }

    toast({ title: "تم التحديث", description: "تم إعادة حساب XP لجميع المعززين" });
    fetchData();
  };

  const topThree = boosters.slice(0, 3);
  const rest = boosters.slice(3);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-3xl font-bold flex items-center gap-2">
              <Trophy className="h-8 w-8 text-primary" />
              نظام التحفيز
            </h1>
            <p className="text-muted-foreground">نظام XP والرتب ولوحة المتصدرين للمعززين</p>
          </div>
          <Button onClick={recalculate} className="gap-2">
            <Zap className="h-4 w-4" />
            إعادة حساب XP
          </Button>
        </div>

        {/* Stats Overview */}
        <div className="grid gap-4 md:grid-cols-4">
          <Card className="border-border/50 bg-card/80">
            <CardContent className="flex items-center gap-4 p-5">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/20 text-primary">
                <Trophy className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">إجمالي المعززين</p>
                <p className="font-display text-2xl font-bold">{boosters.length}</p>
              </div>
            </CardContent>
          </Card>
          <Card className="border-border/50 bg-card/80">
            <CardContent className="flex items-center gap-4 p-5">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-yellow-500/20 text-yellow-400">
                <Star className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">ذهبي+</p>
                <p className="font-display text-2xl font-bold">
                  {boosters.filter(b => ["gold", "elite", "diamond"].includes(b.badge)).length}
                </p>
              </div>
            </CardContent>
          </Card>
          <Card className="border-border/50 bg-card/80">
            <CardContent className="flex items-center gap-4 p-5">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gaming-green/20 text-gaming-green">
                <TrendingUp className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">أعلى XP</p>
                <p className="font-display text-2xl font-bold">{boosters[0]?.xp || 0}</p>
              </div>
            </CardContent>
          </Card>
          <Card className="border-border/50 bg-card/80">
            <CardContent className="flex items-center gap-4 p-5">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gaming-orange/20 text-gaming-orange">
                <Flame className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">إجمالي XP</p>
                <p className="font-display text-2xl font-bold">
                  {boosters.reduce((s, b) => s + (b.xp || 0), 0)}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Leaderboard Top 3 */}
        {topThree.length > 0 && (
          <div className="grid gap-4 md:grid-cols-3">
            {topThree.map((b, i) => {
              const bc = badgeConfig[b.badge] || badgeConfig.bronze;
              const Icon = bc.icon;
              const podiumColors = [
                "border-yellow-500/50 glow-primary",
                "border-gray-400/50",
                "border-amber-700/50",
              ];
              return (
                <Card key={b.id} className={`border bg-card/80 ${podiumColors[i] || ""}`}>
                  <CardContent className="p-6 text-center space-y-3">
                    <div className="text-4xl font-display font-bold text-muted-foreground">
                      #{i + 1}
                    </div>
                    <div className="flex justify-center">
                      <div className={`h-16 w-16 rounded-full flex items-center justify-center border-2 ${bc.color}`}>
                        <Icon className="h-8 w-8" />
                      </div>
                    </div>
                    <h3 className="font-display text-xl font-bold">
                      {b.bot_users?.first_name || b.bot_users?.username || "معزز"}
                    </h3>
                    <Badge className={`${bc.color} border`} variant="secondary">{bc.label}</Badge>
                    <div className="space-y-1">
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">XP</span>
                        <span className="font-bold text-primary">{b.xp}</span>
                      </div>
                      <Progress value={getXpProgress(b.xp)} className="h-2" />
                      <p className="text-xs text-muted-foreground">المستوى {b.level}</p>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <div className="rounded-lg bg-secondary/50 p-2">
                        <p className="text-muted-foreground">طلبات</p>
                        <p className="font-bold">{b.total_orders_completed}</p>
                      </div>
                      <div className="rounded-lg bg-secondary/50 p-2">
                        <p className="text-muted-foreground">أرباح</p>
                        <p className="font-bold">${Number(b.total_earnings).toFixed(0)}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {/* Full Leaderboard */}
        <Card className="border-border/50 bg-card/80">
          <CardHeader>
            <CardTitle className="font-display text-xl flex items-center gap-2">
              <Medal className="h-5 w-5 text-primary" />
              لوحة المتصدرين الكاملة
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-center py-8 text-muted-foreground">جاري التحميل...</p>
            ) : boosters.length === 0 ? (
              <div className="text-center py-8 space-y-2">
                <Trophy className="h-12 w-12 mx-auto text-muted-foreground/40" />
                <p className="text-muted-foreground">لا يوجد معززين بعد</p>
                <p className="text-sm text-muted-foreground">اضغط "إعادة حساب XP" لتهيئة البيانات</p>
              </div>
            ) : (
              <div className="space-y-2">
                {boosters.map((b, i) => {
                  const bc = badgeConfig[b.badge] || badgeConfig.bronze;
                  return (
                    <div
                      key={b.id}
                      className="flex items-center gap-4 rounded-lg bg-secondary/40 p-4 transition-colors hover:bg-secondary/60"
                    >
                      <span className="font-display text-lg font-bold text-muted-foreground w-8 text-center">
                        {i + 1}
                      </span>
                      <div className={`h-10 w-10 rounded-full flex items-center justify-center border ${bc.color}`}>
                        <bc.icon className="h-5 w-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium truncate">
                          {b.bot_users?.first_name || b.bot_users?.username || "معزز"}
                        </p>
                        <div className="flex items-center gap-2 mt-1">
                          <Badge className={`${bc.color} border text-xs`} variant="secondary">{bc.label}</Badge>
                          <span className="text-xs text-muted-foreground">مستوى {b.level}</span>
                        </div>
                      </div>
                      <div className="text-left space-y-1 min-w-[120px]">
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-xs text-muted-foreground">XP</span>
                          <span className="font-display font-bold text-primary">{b.xp}</span>
                        </div>
                        <Progress value={getXpProgress(b.xp)} className="h-1.5" />
                      </div>
                      <div className="text-center min-w-[60px]">
                        <p className="text-xs text-muted-foreground">طلبات</p>
                        <p className="font-bold">{b.total_orders_completed}</p>
                      </div>
                      <div className="text-center min-w-[70px]">
                        <p className="text-xs text-muted-foreground">أرباح</p>
                        <p className="font-bold">${Number(b.total_earnings).toFixed(0)}</p>
                      </div>
                    </div>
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

export default Gamification;
