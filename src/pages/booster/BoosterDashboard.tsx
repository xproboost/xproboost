import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import BoosterLayout from "@/components/BoosterLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { motion } from "framer-motion";
import { useCurrency } from "@/hooks/useCurrency";
import { ShoppingCart, Clock, CheckCircle, Wallet, Trophy, Zap, Loader2 } from "lucide-react";

const statusLabels: Record<string, string> = {
  new: "جديد", in_progress: "قيد التنفيذ", completed: "مكتمل", cancelled: "ملغي",
};
const statusColors: Record<string, string> = {
  new: "bg-blue-500/20 text-blue-400",
  in_progress: "bg-yellow-500/20 text-yellow-400",
  completed: "bg-gaming-green/20 text-gaming-green",
  cancelled: "bg-destructive/20 text-destructive",
};

const StatCard = ({ title, value, icon: Icon, color, delay = 0 }: any) => (
  <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay }}>
    <Card className="glass-card border-glow">
      <CardContent className="flex items-center gap-4 p-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
          <Icon className={`h-6 w-6 ${color}`} />
        </div>
        <div>
          <p className="text-2xl font-display font-bold">{value}</p>
          <p className="text-sm text-muted-foreground">{title}</p>
        </div>
      </CardContent>
    </Card>
  </motion.div>
);

const BoosterDashboard = () => {
  const { user } = useAuth();
  const { format } = useCurrency();
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<any>(null);
  const [stats, setStats] = useState({ total: 0, active: 0, completed: 0, earnings: 0, level: 1, xp: 0 });
  const [recentOrders, setRecentOrders] = useState<any[]>([]);

  useEffect(() => {
    if (!user) return;
    const load = async () => {
      // Profile
      const { data: prof } = await supabase.from("profiles").select("*").eq("user_id", user.id).single();
      setProfile(prof);

      // Find the bot_user linked to this web user (by matching display_name or we get all assigned orders)
      // For booster, we fetch orders assigned to them. We need a link between auth user and bot_user.
      // For now, fetch all orders (boosters see orders assigned to them via chat_rooms or all in_progress)
      const { data: orders } = await supabase
        .from("orders")
        .select("*, packages(name, game_id, games:game_id(name))")
        .order("created_at", { ascending: false })
        .limit(20);

      const allOrders = orders || [];
      setRecentOrders(allOrders.slice(0, 8));
      setStats({
        total: allOrders.length,
        active: allOrders.filter(o => o.status === "in_progress" || o.status === "new").length,
        completed: allOrders.filter(o => o.status === "completed").length,
        earnings: allOrders.filter(o => o.status === "completed").reduce((s: number, o: any) => s + (o.booster_profit || 0), 0),
        level: 1,
        xp: 0,
      });

      setLoading(false);
    };
    load();
  }, [user]);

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
        {/* Welcome */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className="font-display text-3xl font-bold">
            مرحباً، <span className="text-primary text-glow">{profile?.display_name || "معزز"}</span> 🎮
          </h1>
          <p className="text-muted-foreground mt-1">تابع طلباتك وأرباحك وإنجازاتك</p>
        </motion.div>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="إجمالي الطلبات" value={stats.total} icon={ShoppingCart} color="text-primary" delay={0} />
          <StatCard title="طلبات نشطة" value={stats.active} icon={Clock} color="text-yellow-400" delay={0.05} />
          <StatCard title="مكتملة" value={stats.completed} icon={CheckCircle} color="text-gaming-green" delay={0.1} />
          <StatCard title="الأرباح" value={format(stats.earnings)} icon={Wallet} color="text-primary" delay={0.15} />
        </div>

        {/* Recent Orders */}
        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="font-display text-xl flex items-center gap-2">
              <Zap className="h-5 w-5 text-primary" />
              آخر الطلبات
            </CardTitle>
          </CardHeader>
          <CardContent>
            {recentOrders.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Trophy className="h-10 w-10 mx-auto mb-2 opacity-30" />
                <p>لا توجد طلبات بعد</p>
              </div>
            ) : (
              <div className="space-y-3">
                {recentOrders.map((order, i) => (
                  <motion.div
                    key={order.id}
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.03 }}
                    className="flex items-center justify-between rounded-lg border border-border/30 bg-secondary/30 p-4"
                  >
                    <div>
                      <p className="font-medium text-sm">{order.packages?.name || "باقة"}</p>
                      <p className="text-xs text-muted-foreground">
                        {order.packages?.games?.name} • {new Date(order.created_at).toLocaleDateString("ar")}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-display font-bold text-gaming-green">{format(order.booster_profit || 0)}</span>
                      <Badge variant="outline" className={statusColors[order.status]}>
                        {statusLabels[order.status] || order.status}
                      </Badge>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </BoosterLayout>
  );
};

export default BoosterDashboard;
