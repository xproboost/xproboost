import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import EmployeeLayout from "@/components/EmployeeLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { motion } from "framer-motion";
import { useCurrency } from "@/hooks/useCurrency";
import { ShoppingCart, Users, UserCheck, Activity, Clock, CheckCircle, TrendingUp } from "lucide-react";

const statusLabels: Record<string, string> = {
  new: "جديد",
  in_progress: "قيد التنفيذ",
  completed: "مكتمل",
  cancelled: "ملغي",
};
const statusColors: Record<string, string> = {
  new: "bg-blue-500/20 text-blue-400",
  in_progress: "bg-yellow-500/20 text-yellow-400",
  completed: "bg-green-500/20 text-green-400",
  cancelled: "bg-red-500/20 text-red-400",
};

const StatCard = ({ title, value, icon: Icon, color, delay = 0 }: any) => (
  <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay }}>
    <Card className="glass-card border-glow">
      <CardContent className="flex items-center gap-4 p-4">
        <div className={`flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10`}>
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

const EmployeeDashboard = () => {
  const { format } = useCurrency();
  const [stats, setStats] = useState({ totalOrders: 0, activeOrders: 0, completedOrders: 0, totalBoosters: 0, totalClients: 0 });
  const [recentOrders, setRecentOrders] = useState<any[]>([]);
  const [recentActivity, setRecentActivity] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      const [ordersRes, usersRes] = await Promise.all([
        supabase.from("orders").select("*, bot_users!orders_bot_user_id_fkey(username, first_name), packages(name, games:game_id(name))").order("created_at", { ascending: false }).limit(20),
        supabase.from("bot_users").select("*"),
      ]);

      const orders = ordersRes.data || [];
      const users = usersRes.data || [];

      setStats({
        totalOrders: orders.length,
        activeOrders: orders.filter(o => o.status === "new" || o.status === "in_progress").length,
        completedOrders: orders.filter(o => o.status === "completed").length,
        totalBoosters: 0, // Will be enhanced with role tracking
        totalClients: users.length,
      });

      setRecentOrders(orders.slice(0, 8));

      // Recent activity = latest status changes
      setRecentActivity(
        orders.slice(0, 10).map(o => ({
          id: o.id,
          type: o.status,
          user: o.bot_users?.username || o.bot_users?.first_name || "مجهول",
          package: o.packages?.name || "باقة",
          game: o.packages?.games?.name || "",
          time: o.updated_at,
          price: o.final_price,
        }))
      );

      setLoading(false);
    };

    fetchData();

    const channel = supabase
      .channel("employee-orders")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => fetchData())
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  if (loading) {
    return (
      <EmployeeLayout>
        <div className="flex min-h-[60vh] items-center justify-center">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-primary border-t-transparent glow-primary" />
        </div>
      </EmployeeLayout>
    );
  }

  return (
    <EmployeeLayout>
      <div className="space-y-6">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className="font-display text-3xl font-bold">
            لوحة <span className="text-primary text-glow">الموظف</span>
          </h1>
          <p className="text-muted-foreground mt-1">متابعة المعززين والعملاء والنشاط العام</p>
        </motion.div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <StatCard title="إجمالي الطلبات" value={stats.totalOrders} icon={ShoppingCart} color="text-primary" delay={0} />
          <StatCard title="طلبات نشطة" value={stats.activeOrders} icon={Clock} color="text-yellow-400" delay={0.05} />
          <StatCard title="مكتملة" value={stats.completedOrders} icon={CheckCircle} color="text-green-400" delay={0.1} />
          <StatCard title="المعززين" value={stats.totalBoosters} icon={UserCheck} color="text-blue-400" delay={0.15} />
          <StatCard title="العملاء" value={stats.totalClients} icon={Users} color="text-purple-400" delay={0.2} />
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          {/* Recent Orders */}
          <Card className="glass-card">
            <CardHeader>
              <CardTitle className="font-display text-lg flex items-center gap-2">
                <ShoppingCart className="h-5 w-5 text-primary" />
                آخر الطلبات
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {recentOrders.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">لا توجد طلبات</p>
              ) : (
                recentOrders.map((order, i) => (
                  <motion.div
                    key={order.id}
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.03 }}
                    className="flex items-center justify-between rounded-lg border border-border/30 bg-secondary/30 p-3"
                  >
                    <div>
                      <p className="text-sm font-medium">
                        {order.bot_users?.username || order.bot_users?.first_name || "مجهول"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {order.packages?.games?.name} • {order.packages?.name}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-display font-bold text-sm text-primary">{format(order.final_price)}</span>
                      <Badge variant="outline" className={statusColors[order.status] || ""}>
                        {statusLabels[order.status] || order.status}
                      </Badge>
                    </div>
                  </motion.div>
                ))
              )}
            </CardContent>
          </Card>

          {/* Activity Feed */}
          <Card className="glass-card">
            <CardHeader>
              <CardTitle className="font-display text-lg flex items-center gap-2">
                <Activity className="h-5 w-5 text-primary" />
                آخر النشاطات
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {recentActivity.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">لا توجد نشاطات</p>
              ) : (
                recentActivity.map((act, i) => (
                  <motion.div
                    key={act.id + i}
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.03 }}
                    className="flex items-center gap-3 rounded-lg border border-border/20 bg-secondary/20 p-3"
                  >
                    <div className={`h-2 w-2 rounded-full ${act.type === "completed" ? "bg-green-400" : act.type === "in_progress" ? "bg-yellow-400" : "bg-blue-400"}`} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">
                        {act.user} — {act.package}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {act.game} • {new Date(act.time).toLocaleDateString("ar")}
                      </p>
                    </div>
                    <Badge variant="outline" className={statusColors[act.type] || ""}>
                      {statusLabels[act.type] || act.type}
                    </Badge>
                  </motion.div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </EmployeeLayout>
  );
};

export default EmployeeDashboard;
