import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import EmployeeLayout from "@/components/EmployeeLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Activity, ShoppingCart, AlertTriangle, Wallet, TrendingUp } from "lucide-react";
import { motion } from "framer-motion";

const EmployeeActivity = () => {
  const [activities, setActivities] = useState<any[]>([]);
  const [stats, setStats] = useState({ todayOrders: 0, todayRevenue: 0, openDisputes: 0, pendingWithdrawals: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchActivity = async () => {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const [ordersRes, disputesRes, withdrawRes] = await Promise.all([
        supabase.from("orders").select("*, bot_users!orders_bot_user_id_fkey(username, first_name), packages(name)").order("updated_at", { ascending: false }).limit(30),
        supabase.from("disputes").select("*").eq("status", "open"),
        supabase.from("withdraw_requests").select("*").eq("status", "pending"),
      ]);

      const orders = ordersRes.data || [];
      const todayOrders = orders.filter(o => new Date(o.created_at) >= today);

      setStats({
        todayOrders: todayOrders.length,
        todayRevenue: todayOrders.reduce((s, o) => s + (Number(o.final_price) || 0), 0),
        openDisputes: (disputesRes.data || []).length,
        pendingWithdrawals: (withdrawRes.data || []).length,
      });

      // Build activity timeline
      const timeline = orders.map(o => ({
        id: o.id,
        type: "order" as const,
        icon: ShoppingCart,
        title: `طلب ${o.status === "new" ? "جديد" : o.status === "completed" ? "مكتمل" : o.status === "in_progress" ? "قيد التنفيذ" : "ملغي"}`,
        description: `${o.bot_users?.username || o.bot_users?.first_name || "مجهول"} — ${o.packages?.name || "باقة"} — $${o.final_price}`,
        time: o.updated_at,
        color: o.status === "completed" ? "text-green-400" : o.status === "in_progress" ? "text-yellow-400" : o.status === "cancelled" ? "text-red-400" : "text-blue-400",
        dotColor: o.status === "completed" ? "bg-green-400" : o.status === "in_progress" ? "bg-yellow-400" : o.status === "cancelled" ? "bg-red-400" : "bg-blue-400",
      }));

      setActivities(timeline);
      setLoading(false);
    };

    fetchActivity();

    const channel = supabase
      .channel("employee-activity")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => fetchActivity())
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  if (loading) {
    return (
      <EmployeeLayout>
        <div className="flex min-h-[60vh] items-center justify-center">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </div>
      </EmployeeLayout>
    );
  }

  return (
    <EmployeeLayout>
      <div className="space-y-6">
        <h1 className="font-display text-2xl font-bold flex items-center gap-2">
          <Activity className="h-6 w-6 text-primary" />
          النشاط العام
        </h1>

        {/* Today Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: "طلبات اليوم", value: stats.todayOrders, icon: ShoppingCart, color: "text-primary" },
            { label: "إيرادات اليوم", value: `$${stats.todayRevenue.toFixed(0)}`, icon: TrendingUp, color: "text-green-400" },
            { label: "نزاعات مفتوحة", value: stats.openDisputes, icon: AlertTriangle, color: "text-yellow-400" },
            { label: "طلبات سحب معلقة", value: stats.pendingWithdrawals, icon: Wallet, color: "text-blue-400" },
          ].map((s, i) => (
            <motion.div key={s.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
              <Card className="glass-card border-glow">
                <CardContent className="flex items-center gap-3 p-4">
                  <s.icon className={`h-5 w-5 ${s.color}`} />
                  <div>
                    <p className="text-xl font-display font-bold">{s.value}</p>
                    <p className="text-xs text-muted-foreground">{s.label}</p>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>

        {/* Activity Timeline */}
        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="font-display text-lg">سجل النشاطات</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="relative space-y-0">
              {/* Timeline line */}
              <div className="absolute right-[11px] top-2 bottom-2 w-px bg-border/50" />

              {activities.map((act, i) => (
                <motion.div
                  key={act.id + i}
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.02 }}
                  className="relative flex gap-4 py-3"
                >
                  <div className={`relative z-10 mt-1 h-[10px] w-[10px] rounded-full ${act.dotColor} ring-2 ring-background flex-shrink-0`} />
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm font-medium ${act.color}`}>{act.title}</p>
                    <p className="text-xs text-muted-foreground mt-0.5 truncate">{act.description}</p>
                    <p className="text-[10px] text-muted-foreground/60 mt-1">
                      {new Date(act.time).toLocaleString("ar", { dateStyle: "short", timeStyle: "short" })}
                    </p>
                  </div>
                </motion.div>
              ))}

              {activities.length === 0 && (
                <p className="text-center text-muted-foreground py-8">لا توجد نشاطات</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </EmployeeLayout>
  );
};

export default EmployeeActivity;
