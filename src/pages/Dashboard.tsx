import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Users, ShoppingCart, CheckCircle, Clock } from "lucide-react";

const StatCard = ({ title, value, icon: Icon, color }: { title: string; value: number; icon: any; color: string }) => (
  <Card className="border-border/50 bg-card/80">
    <CardContent className="flex items-center gap-4 p-6">
      <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${color}`}>
        <Icon className="h-6 w-6" />
      </div>
      <div>
        <p className="text-sm text-muted-foreground">{title}</p>
        <p className="font-display text-3xl font-bold">{value}</p>
      </div>
    </CardContent>
  </Card>
);

const statusColors: Record<string, string> = {
  new: "bg-gaming-orange/20 text-gaming-orange",
  in_progress: "bg-primary/20 text-primary",
  completed: "bg-gaming-green/20 text-gaming-green",
  cancelled: "bg-destructive/20 text-destructive",
};

const statusLabels: Record<string, string> = {
  new: "جديد",
  in_progress: "قيد التنفيذ",
  completed: "مكتمل",
  cancelled: "ملغي",
};

const Dashboard = () => {
  const [stats, setStats] = useState({ users: 0, newOrders: 0, completed: 0, inProgress: 0 });
  const [recentOrders, setRecentOrders] = useState<any[]>([]);

  useEffect(() => {
    const fetchStats = async () => {
      const [usersRes, ordersRes] = await Promise.all([
        supabase.from("bot_users").select("id", { count: "exact", head: true }),
        supabase.from("orders").select("status"),
      ]);

      const orders = ordersRes.data || [];
      setStats({
        users: usersRes.count || 0,
        newOrders: orders.filter(o => o.status === "new").length,
        completed: orders.filter(o => o.status === "completed").length,
        inProgress: orders.filter(o => o.status === "in_progress").length,
      });
    };

    const fetchRecent = async () => {
      const { data } = await supabase
        .from("orders")
        .select("*, bot_users!orders_bot_user_id_fkey(username, first_name), packages(name, games(name))")
        .order("created_at", { ascending: false })
        .limit(5);
      setRecentOrders(data || []);
    };

    fetchStats();
    fetchRecent();

    const channel = supabase
      .channel("orders-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => {
        fetchStats();
        fetchRecent();
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-3xl font-bold">لوحة التحكم</h1>
          <p className="text-muted-foreground">نظرة عامة على نشاط Xpro BOOST</p>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <StatCard title="المستخدمين" value={stats.users} icon={Users} color="bg-primary/20 text-primary" />
          <StatCard title="طلبات جديدة" value={stats.newOrders} icon={ShoppingCart} color="bg-gaming-orange/20 text-gaming-orange" />
          <StatCard title="قيد التنفيذ" value={stats.inProgress} icon={Clock} color="bg-accent/20 text-accent" />
          <StatCard title="مكتملة" value={stats.completed} icon={CheckCircle} color="bg-gaming-green/20 text-gaming-green" />
        </div>

        <Card className="border-border/50 bg-card/80">
          <CardHeader>
            <CardTitle className="font-display text-xl">آخر الطلبات</CardTitle>
          </CardHeader>
          <CardContent>
            {recentOrders.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">لا توجد طلبات بعد</p>
            ) : (
              <div className="space-y-3">
                {recentOrders.map((order) => (
                  <div key={order.id} className="flex items-center justify-between rounded-lg bg-secondary/50 p-4">
                    <div>
                      <p className="font-medium">{order.bot_users?.first_name || order.bot_users?.username || "مستخدم"}</p>
                      <p className="text-sm text-muted-foreground">
                        {order.packages?.games?.name} - {order.packages?.name}
                      </p>
                    </div>
                    <Badge className={statusColors[order.status] || ""} variant="secondary">
                      {statusLabels[order.status] || order.status}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default Dashboard;
