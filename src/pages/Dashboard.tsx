import { useEffect, useState } from "react";
import type { LucideIcon } from "lucide-react";
import {
  AlertTriangle,
  Clock,
  DollarSign,
  Gavel,
  Loader2,
  RefreshCw,
  ShoppingCart,
  Store,
  TrendingUp,
  UserCheck,
  Users,
  Wallet,
} from "lucide-react";
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useCurrency } from "@/hooks/useCurrency";
import {
  parseAdminDashboardMetrics,
  type DashboardDailyMetric,
  type DashboardRecentOrder,
  type DashboardStats,
} from "@/lib/adminDashboardMetrics";

const emptyStats: DashboardStats = {
  users: 0,
  boosters: 0,
  clients: 0,
  totalOrders: 0,
  newOrders: 0,
  completed: 0,
  inProgress: 0,
  cancelled: 0,
  todayOrders: 0,
  todayRevenue: 0,
  todayCommission: 0,
  monthRevenue: 0,
  monthCommission: 0,
  monthBoosterPayout: 0,
  pendingWithdrawals: 0,
  pendingKYC: 0,
  activeAuctions: 0,
  openDisputes: 0,
  marketplaceListings: 0,
};

type StatCardProps = {
  title: string;
  value: string | number;
  icon: LucideIcon;
  color: string;
  subtitle?: string;
};

const StatCard = ({ title, value, icon: Icon, color, subtitle }: StatCardProps) => (
  <Card className="border-border/50 bg-card/80">
    <CardContent className="flex items-center gap-4 p-5">
      <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${color}`}>
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>
      <div className="min-w-0">
        <p className="truncate text-xs text-muted-foreground">{title}</p>
        <p className="font-display text-2xl font-bold tabular-nums">{value}</p>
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

const PIE_COLORS = [
  "hsl(var(--gaming-orange))",
  "hsl(var(--primary))",
  "hsl(var(--gaming-green))",
  "hsl(var(--destructive))",
];

const getErrorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "حدث خطأ غير متوقع أثناء تحميل لوحة التحكم.";

const Dashboard = () => {
  const { format } = useCurrency();
  const [stats, setStats] = useState<DashboardStats>(emptyStats);
  const [recentOrders, setRecentOrders] = useState<DashboardRecentOrder[]>([]);
  const [dailyData, setDailyData] = useState<DashboardDailyMetric[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [dashboardError, setDashboardError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;

    const fetchAll = async () => {
      setLoading(true);
      try {
        const { data, error } = await supabase.rpc("get_admin_dashboard_metrics");
        if (!active) return;
        if (error) throw error;

        const metrics = parseAdminDashboardMetrics(data);
        setStats(metrics.stats);
        setDailyData(metrics.daily);
        setRecentOrders(metrics.recentOrders);
        setDashboardError(null);
        setHasLoaded(true);
      } catch (error: unknown) {
        if (active) setDashboardError(getErrorMessage(error));
      } finally {
        if (active) setLoading(false);
      }
    };

    void fetchAll();

    const refresh = () => {
      void fetchAll();
    };

    const channel = supabase
      .channel("admin-dashboard-metrics")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "bot_users" }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "withdraw_requests" }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "kyc_verifications" }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "auctions" }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "disputes" }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "marketplace_accounts" }, refresh)
      .subscribe();

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [refreshKey]);

  const dailyChartData = dailyData.map((item) => ({
    ...item,
    dayLabel: new Intl.DateTimeFormat("ar-EG", {
      weekday: "short",
      timeZone: "Africa/Cairo",
    }).format(new Date(`${item.day}T12:00:00Z`)),
  }));

  const orderStatusData = [
    { name: "جديد", value: stats.newOrders },
    { name: "قيد التنفيذ", value: stats.inProgress },
    { name: "مكتمل", value: stats.completed },
    { name: "ملغي", value: stats.cancelled },
  ].filter((item) => item.value > 0);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl font-bold">لوحة التحكم</h1>
            <p className="text-muted-foreground">مؤشرات تشغيلية ومالية محدثة لمنصة Xpro BOOST</p>
          </div>
          <Button
            variant="outline"
            onClick={() => setRefreshKey((value) => value + 1)}
            disabled={loading}
          >
            {loading ? <Loader2 className="ml-2 h-4 w-4 animate-spin" /> : <RefreshCw className="ml-2 h-4 w-4" />}
            تحديث البيانات
          </Button>
        </div>

        {dashboardError && (
          <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4">
            <p className="font-semibold text-destructive">
              {hasLoaded ? "تعذر تحديث البيانات — المعروض هو آخر تحميل ناجح." : "تعذر تحميل بيانات لوحة التحكم."}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">{dashboardError}</p>
            {!hasLoaded && (
              <Button className="mt-3" size="sm" variant="outline" onClick={() => setRefreshKey((value) => value + 1)}>
                إعادة المحاولة
              </Button>
            )}
          </div>
        )}

        {loading && !hasLoaded && (
          <div role="status" className="flex items-center justify-center gap-2 rounded-xl border border-border/50 bg-card/60 py-12 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" />
            جار تحميل المؤشرات التشغيلية والمالية...
          </div>
        )}

        {hasLoaded && (
          <>
            <section aria-labelledby="today-stats-heading">
              <h2 id="today-stats-heading" className="mb-3 flex items-center gap-2 font-display text-lg font-semibold">
                <TrendingUp className="h-5 w-5 text-primary" aria-hidden="true" />
                إحصائيات اليوم
              </h2>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatCard title="طلبات اليوم" value={stats.todayOrders} icon={ShoppingCart} color="bg-gaming-orange/20 text-gaming-orange" />
                <StatCard title="إيرادات اليوم" value={format(stats.todayRevenue)} icon={DollarSign} color="bg-gaming-green/20 text-gaming-green" />
                <StatCard title="عمولة اليوم" value={format(stats.todayCommission)} icon={TrendingUp} color="bg-primary/20 text-primary" />
                <StatCard title="المستخدمون" value={stats.users} icon={Users} color="bg-accent/20 text-accent" subtitle={`${stats.boosters} معزز · ${stats.clients} عميل`} />
              </div>
            </section>

            <section aria-labelledby="month-stats-heading">
              <h2 id="month-stats-heading" className="mb-3 flex items-center gap-2 font-display text-lg font-semibold">
                <DollarSign className="h-5 w-5 text-gaming-green" aria-hidden="true" />
                الإيرادات الشهرية
              </h2>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatCard title="إجمالي الإيرادات" value={format(stats.monthRevenue)} icon={DollarSign} color="bg-gaming-green/20 text-gaming-green" />
                <StatCard title="العمولات" value={format(stats.monthCommission)} icon={TrendingUp} color="bg-primary/20 text-primary" />
                <StatCard title="مدفوعات المعززين" value={format(stats.monthBoosterPayout)} icon={Wallet} color="bg-gaming-orange/20 text-gaming-orange" />
                <StatCard title="إجمالي الطلبات" value={stats.totalOrders} icon={ShoppingCart} color="bg-accent/20 text-accent" />
              </div>
            </section>

            <section aria-label="التنبيهات التشغيلية" className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
              <StatCard title="طلبات جديدة" value={stats.newOrders} icon={Clock} color="bg-gaming-orange/20 text-gaming-orange" />
              <StatCard title="سحوبات معلقة" value={stats.pendingWithdrawals} icon={Wallet} color="bg-destructive/20 text-destructive" />
              <StatCard title="توثيق معلق" value={stats.pendingKYC} icon={UserCheck} color="bg-accent/20 text-accent" />
              <StatCard title="نزاعات مفتوحة" value={stats.openDisputes} icon={AlertTriangle} color="bg-destructive/20 text-destructive" />
              <StatCard title="مزادات نشطة" value={stats.activeAuctions} icon={Gavel} color="bg-primary/20 text-primary" />
              <StatCard title="عروض السوق" value={stats.marketplaceListings} icon={Store} color="bg-accent/20 text-accent" />
            </section>

            <div className="grid gap-4 lg:grid-cols-3">
              <Card className="border-border/50 bg-card/80 lg:col-span-2">
                <CardHeader>
                  <CardTitle className="font-display text-base">الطلبات والإيرادات (آخر 7 أيام)</CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={240}>
                    <BarChart data={dailyChartData}>
                      <XAxis dataKey="dayLabel" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }} axisLine={false} tickLine={false} />
                      <Tooltip
                        contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, color: "hsl(var(--foreground))" }}
                        formatter={(value: number, name: string) => [name === "orders" ? value : format(value), name === "orders" ? "طلبات" : "إيرادات"]}
                      />
                      <Bar dataKey="orders" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="revenue" fill="hsl(var(--gaming-green))" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card className="border-border/50 bg-card/80">
                <CardHeader>
                  <CardTitle className="font-display text-base">توزيع حالة الطلبات</CardTitle>
                </CardHeader>
                <CardContent className="flex items-center justify-center">
                  {orderStatusData.length > 0 ? (
                    <ResponsiveContainer width="100%" height={240}>
                      <PieChart>
                        <Pie
                          data={orderStatusData}
                          cx="50%"
                          cy="50%"
                          innerRadius={50}
                          outerRadius={82}
                          dataKey="value"
                          nameKey="name"
                          label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                        >
                          {orderStatusData.map((item, index) => (
                            <Cell key={item.name} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, color: "hsl(var(--foreground))" }} />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <p className="py-12 text-muted-foreground">لا توجد طلبات</p>
                  )}
                </CardContent>
              </Card>
            </div>

            <Card className="border-border/50 bg-card/80">
              <CardHeader>
                <CardTitle className="font-display text-base">آخر الطلبات</CardTitle>
              </CardHeader>
              <CardContent>
                {recentOrders.length === 0 ? (
                  <p className="py-8 text-center text-muted-foreground">لا توجد طلبات بعد</p>
                ) : (
                  <div className="space-y-2">
                    {recentOrders.map((order) => (
                      <div key={order.id} className="flex items-center justify-between gap-3 rounded-lg bg-secondary/50 p-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{order.client_name}</p>
                          <p className="truncate text-xs text-muted-foreground">
                            {order.game_name || "لعبة غير محددة"} — {order.package_name || "باقة غير محددة"}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="text-sm font-semibold tabular-nums">{format(order.final_price)}</span>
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
          </>
        )}
      </div>
    </DashboardLayout>
  );
};

export default Dashboard;
