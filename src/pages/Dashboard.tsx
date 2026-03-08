import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useCurrency } from "@/hooks/useCurrency";
import {
  Users, ShoppingCart, CheckCircle, Clock, DollarSign, TrendingUp,
  Wallet, AlertTriangle, Gavel, Store, UserCheck, ArrowUpRight, ArrowDownRight
} from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";

const StatCard = ({ title, value, icon: Icon, color, subtitle }: { title: string; value: string | number; icon: any; color: string; subtitle?: string }) => (
  <Card className="border-border/50 bg-card/80">
    <CardContent className="flex items-center gap-4 p-5">
      <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${color}`}>
        <Icon className="h-5 w-5" />
      </div>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground truncate">{title}</p>
        <p className="font-display text-2xl font-bold">{value}</p>
        {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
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

const PIE_COLORS = ["hsl(var(--gaming-orange))", "hsl(var(--primary))", "hsl(var(--gaming-green))", "hsl(var(--destructive))"];

const Dashboard = () => {
  const { format } = useCurrency();
  const [stats, setStats] = useState({
    users: 0, boosters: 0, clients: 0,
    newOrders: 0, completed: 0, inProgress: 0, cancelled: 0, totalOrders: 0,
    todayOrders: 0, todayRevenue: 0, todayCommission: 0,
    monthRevenue: 0, monthCommission: 0, monthBoosterPayout: 0,
    pendingWithdrawals: 0, pendingKYC: 0,
    activeAuctions: 0, openDisputes: 0,
    marketplaceListings: 0,
  });
  const [recentOrders, setRecentOrders] = useState<any[]>([]);
  const [dailyData, setDailyData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAll = async () => {
      setLoading(true);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const todayISO = today.toISOString();

      const monthStart = new Date(today.getFullYear(), today.getMonth(), 1).toISOString();

      const [
        usersRes, ordersRes, todayOrdersRes,
        withdrawRes, kycRes, auctionRes, disputeRes, marketplaceRes,
        recentRes
      ] = await Promise.all([
        supabase.from("bot_users").select("user_type"),
        supabase.from("orders").select("status, final_price, commission_amount, booster_profit, created_at"),
        supabase.from("orders").select("final_price, commission_amount").gte("created_at", todayISO),
        supabase.from("withdraw_requests").select("id", { count: "exact", head: true }).eq("status", "pending"),
        supabase.from("kyc_verifications").select("id", { count: "exact", head: true }).eq("status", "pending"),
        supabase.from("auctions").select("id", { count: "exact", head: true }).eq("status", "active"),
        supabase.from("disputes").select("id", { count: "exact", head: true }).eq("status", "open"),
        supabase.from("marketplace_accounts").select("id", { count: "exact", head: true }).eq("status", "approved"),
        supabase.from("orders")
          .select("*, bot_users!orders_bot_user_id_fkey(username, first_name), packages(name, games(name))")
          .order("created_at", { ascending: false }).limit(6),
      ]);

      const users = usersRes.data || [];
      const orders = ordersRes.data || [];
      const todayOrders = todayOrdersRes.data || [];

      const monthOrders = orders.filter(o => o.created_at >= monthStart);

      // Build daily chart data (last 7 days)
      const days: any[] = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        d.setHours(0, 0, 0, 0);
        const nextD = new Date(d);
        nextD.setDate(nextD.getDate() + 1);
        const dayOrders = orders.filter(o => o.created_at >= d.toISOString() && o.created_at < nextD.toISOString());
        days.push({
          day: d.toLocaleDateString("ar-EG", { weekday: "short" }),
          orders: dayOrders.length,
          revenue: dayOrders.reduce((s, o) => s + (o.final_price || 0), 0),
        });
      }
      setDailyData(days);

      setStats({
        users: users.length,
        boosters: users.filter(u => u.user_type === "booster").length,
        clients: users.filter(u => u.user_type === "client").length,
        totalOrders: orders.length,
        newOrders: orders.filter(o => o.status === "new").length,
        completed: orders.filter(o => o.status === "completed").length,
        inProgress: orders.filter(o => o.status === "in_progress").length,
        cancelled: orders.filter(o => o.status === "cancelled").length,
        todayOrders: todayOrders.length,
        todayRevenue: todayOrders.reduce((s, o) => s + (o.final_price || 0), 0),
        todayCommission: todayOrders.reduce((s, o) => s + (o.commission_amount || 0), 0),
        monthRevenue: monthOrders.reduce((s, o) => s + (o.final_price || 0), 0),
        monthCommission: monthOrders.reduce((s, o) => s + (o.commission_amount || 0), 0),
        monthBoosterPayout: monthOrders.reduce((s, o) => s + (o.booster_profit || 0), 0),
        pendingWithdrawals: withdrawRes.count || 0,
        pendingKYC: kycRes.count || 0,
        activeAuctions: auctionRes.count || 0,
        openDisputes: disputeRes.count || 0,
        marketplaceListings: marketplaceRes.count || 0,
      });
      setRecentOrders(recentRes.data || []);
      setLoading(false);
    };

    fetchAll();

    const channel = supabase
      .channel("dashboard-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => fetchAll())
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  const orderStatusData = [
    { name: "جديد", value: stats.newOrders },
    { name: "قيد التنفيذ", value: stats.inProgress },
    { name: "مكتمل", value: stats.completed },
    { name: "ملغي", value: stats.cancelled },
  ].filter(d => d.value > 0);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-3xl font-bold">لوحة التحكم</h1>
          <p className="text-muted-foreground">نظرة عامة شاملة على نشاط Xpro BOOST</p>
        </div>

        {/* Today's Highlights */}
        <div>
          <h2 className="font-display text-lg font-semibold mb-3 flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-primary" /> إحصائيات اليوم
          </h2>
          <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
            <StatCard title="طلبات اليوم" value={stats.todayOrders} icon={ShoppingCart} color="bg-gaming-orange/20 text-gaming-orange" />
            <StatCard title="إيرادات اليوم" value={`$${stats.todayRevenue.toFixed(0)}`} icon={DollarSign} color="bg-gaming-green/20 text-gaming-green" />
            <StatCard title="عمولة اليوم" value={`$${stats.todayCommission.toFixed(0)}`} icon={TrendingUp} color="bg-primary/20 text-primary" />
            <StatCard title="المستخدمين" value={stats.users} icon={Users} color="bg-accent/20 text-accent" subtitle={`${stats.boosters} معزز · ${stats.clients} عميل`} />
          </div>
        </div>

        {/* Monthly Revenue */}
        <div>
          <h2 className="font-display text-lg font-semibold mb-3 flex items-center gap-2">
            <DollarSign className="h-5 w-5 text-gaming-green" /> الإيرادات الشهرية
          </h2>
          <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
            <StatCard title="إجمالي الإيرادات" value={`$${stats.monthRevenue.toFixed(0)}`} icon={DollarSign} color="bg-gaming-green/20 text-gaming-green" />
            <StatCard title="العمولات" value={`$${stats.monthCommission.toFixed(0)}`} icon={TrendingUp} color="bg-primary/20 text-primary" />
            <StatCard title="مدفوعات المعززين" value={`$${stats.monthBoosterPayout.toFixed(0)}`} icon={Wallet} color="bg-gaming-orange/20 text-gaming-orange" />
            <StatCard title="إجمالي الطلبات" value={stats.totalOrders} icon={ShoppingCart} color="bg-accent/20 text-accent" />
          </div>
        </div>

        {/* Alerts Row */}
        <div className="grid gap-3 grid-cols-2 lg:grid-cols-5">
          <StatCard title="طلبات جديدة" value={stats.newOrders} icon={Clock} color="bg-gaming-orange/20 text-gaming-orange" />
          <StatCard title="سحوبات معلقة" value={stats.pendingWithdrawals} icon={Wallet} color="bg-destructive/20 text-destructive" />
          <StatCard title="KYC معلق" value={stats.pendingKYC} icon={UserCheck} color="bg-accent/20 text-accent" />
          <StatCard title="نزاعات مفتوحة" value={stats.openDisputes} icon={AlertTriangle} color="bg-destructive/20 text-destructive" />
          <StatCard title="مزادات نشطة" value={stats.activeAuctions} icon={Gavel} color="bg-primary/20 text-primary" />
        </div>

        {/* Charts */}
        <div className="grid gap-4 lg:grid-cols-3">
          {/* Bar Chart - Last 7 Days */}
          <Card className="border-border/50 bg-card/80 lg:col-span-2">
            <CardHeader>
              <CardTitle className="font-display text-base">الطلبات والإيرادات (آخر 7 أيام)</CardTitle>
            </CardHeader>
            <CardContent>
              {dailyData.length > 0 ? (
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={dailyData}>
                    <XAxis dataKey="day" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, color: "hsl(var(--foreground))" }}
                      formatter={(value: number, name: string) => [name === "orders" ? value : `$${value}`, name === "orders" ? "طلبات" : "إيرادات"]}
                    />
                    <Bar dataKey="orders" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="revenue" fill="hsl(var(--gaming-green))" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-center text-muted-foreground py-12">لا توجد بيانات</p>
              )}
            </CardContent>
          </Card>

          {/* Pie Chart - Order Status */}
          <Card className="border-border/50 bg-card/80">
            <CardHeader>
              <CardTitle className="font-display text-base">توزيع حالة الطلبات</CardTitle>
            </CardHeader>
            <CardContent className="flex items-center justify-center">
              {orderStatusData.length > 0 ? (
                <ResponsiveContainer width="100%" height={220}>
                  <PieChart>
                    <Pie data={orderStatusData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} dataKey="value" nameKey="name" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                      {orderStatusData.map((_, i) => (
                        <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, color: "hsl(var(--foreground))" }} />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-muted-foreground py-12">لا توجد طلبات</p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Recent Orders */}
        <Card className="border-border/50 bg-card/80">
          <CardHeader>
            <CardTitle className="font-display text-base">آخر الطلبات</CardTitle>
          </CardHeader>
          <CardContent>
            {recentOrders.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">لا توجد طلبات بعد</p>
            ) : (
              <div className="space-y-2">
                {recentOrders.map((order) => (
                  <div key={order.id} className="flex items-center justify-between rounded-lg bg-secondary/50 p-3">
                    <div className="min-w-0">
                      <p className="font-medium text-sm truncate">{order.bot_users?.first_name || order.bot_users?.username || "مستخدم"}</p>
                      <p className="text-xs text-muted-foreground truncate">
                        {order.packages?.games?.name} — {order.packages?.name}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-sm font-semibold">${order.final_price}</span>
                      <Badge className={statusColors[order.status] || ""} variant="secondary">
                        {statusLabels[order.status] || order.status}
                      </Badge>
                    </div>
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
