import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useCurrency } from "@/hooks/useCurrency";
import { TrendingUp, DollarSign, ShoppingCart, Star, BarChart2 } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from "recharts";

const COLORS = ["hsl(var(--primary))", "#F97316", "#22C55E", "#A855F7", "#EAB308", "#06B6D4"];

const ProfitDashboard = () => {
  const { format } = useCurrency();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase
      .from("orders")
      .select("*, services(name, game_id, commission_rate, service_type), games:services(games(name))")
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        setOrders(data || []);
        setLoading(false);
      });
  }, []);

  // Compute totals from orders that have final_price set
  const pricedOrders = orders.filter((o) => o.final_price > 0);
  const totalRevenue = pricedOrders.reduce((a, o) => a + +o.final_price, 0);
  const totalCommission = pricedOrders.reduce((a, o) => a + +o.commission_amount, 0);
  const totalBoosterProfit = pricedOrders.reduce((a, o) => a + +o.booster_profit, 0);
  const avgOrderValue = pricedOrders.length ? totalRevenue / pricedOrders.length : 0;

  // Per game breakdown (group by game via service)
  const byGame: Record<string, { name: string; revenue: number; commission: number; count: number }> = {};
  for (const o of pricedOrders) {
    const gameName = o.services?.game_id || "أخرى";
    if (!byGame[gameName]) byGame[gameName] = { name: gameName, revenue: 0, commission: 0, count: 0 };
    byGame[gameName].revenue += +o.final_price;
    byGame[gameName].commission += +o.commission_amount;
    byGame[gameName].count += 1;
  }

  // Orders by status
  const byStatus: Record<string, number> = {};
  for (const o of orders) {
    byStatus[o.status] = (byStatus[o.status] || 0) + 1;
  }
  const statusData = Object.entries(byStatus).map(([name, value]) => ({ name, value }));

  // Daily revenue for chart (last 7 days)
  const last7: Record<string, number> = {};
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    last7[d.toLocaleDateString("ar-EG", { weekday: "short" })] = 0;
  }
  for (const o of pricedOrders) {
    const d = new Date(o.created_at).toLocaleDateString("ar-EG", { weekday: "short" });
    if (last7[d] !== undefined) last7[d] += +o.final_price;
  }
  const dailyData = Object.entries(last7).map(([day, revenue]) => ({ day, revenue }));

  // Service type breakdown
  const byType: Record<string, { label: string; count: number; revenue: number }> = {};
  for (const o of pricedOrders) {
    const t = o.services?.service_type || "unknown";
    if (!byType[t]) byType[t] = { label: t, count: 0, revenue: 0 };
    byType[t].count += 1;
    byType[t].revenue += +o.final_price;
  }
  const typeData = Object.values(byType).sort((a, b) => b.revenue - a.revenue);

  const StatCard = ({ title, value, sub, icon: Icon, color }: any) => (
    <Card className={`border-${color}/30 bg-${color}/5`}>
      <CardContent className="p-5 flex items-center gap-4">
        <div className={`p-3 rounded-xl bg-${color}/10`}>
          <Icon size={24} className={`text-${color}`} />
        </div>
        <div>
          <p className="text-muted-foreground text-xs">{title}</p>
          <p className="text-2xl font-bold font-display">{value}</p>
          {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
        </div>
      </CardContent>
    </Card>
  );

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-3xl font-bold flex items-center gap-3">
            <BarChart2 className="text-primary" />
            لوحة الأرباح والإيرادات
          </h1>
          <p className="text-muted-foreground">تحليل مالي شامل لمنصة Xpro BOOST</p>
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="إجمالي الإيرادات" value={`$${totalRevenue.toFixed(2)}`} icon={DollarSign} color="gaming-green" />
          <StatCard title="عمولة المنصة" value={`$${totalCommission.toFixed(2)}`} icon={TrendingUp} color="primary" />
          <StatCard title="أرباح البوسترز" value={`$${totalBoosterProfit.toFixed(2)}`} icon={Star} color="gaming-orange" />
          <StatCard title="متوسط قيمة الطلب" value={`$${avgOrderValue.toFixed(2)}`} sub={`${orders.length} طلب إجمالي`} icon={ShoppingCart} color="primary" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Daily Revenue Chart */}
          <Card className="border-border/50 bg-card/80">
            <CardHeader>
              <CardTitle className="text-base">إيرادات آخر 7 أيام</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={dailyData}>
                  <XAxis dataKey="day" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                  <Tooltip
                    contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }}
                    formatter={(v: any) => [`$${(+v).toFixed(2)}`, "إيرادات"]}
                  />
                  <Bar dataKey="revenue" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* Order Status Pie */}
          <Card className="border-border/50 bg-card/80">
            <CardHeader>
              <CardTitle className="text-base">توزيع حالات الطلبات</CardTitle>
            </CardHeader>
            <CardContent>
              {statusData.length === 0 ? (
                <div className="h-48 flex items-center justify-center text-muted-foreground text-sm">لا توجد طلبات بعد</div>
              ) : (
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie data={statusData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={70} label={({ name, value }) => `${name}: ${value}`}>
                      {statusData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                    </Pie>
                    <Legend />
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Service Type Breakdown */}
        <Card className="border-border/50 bg-card/80">
          <CardHeader>
            <CardTitle className="text-base">الإيرادات حسب نوع الخدمة</CardTitle>
          </CardHeader>
          <CardContent>
            {typeData.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground text-sm">لا توجد بيانات كافية – ابدأ بقبول طلبات مع أسعار محددة</div>
            ) : (
              <div className="space-y-3">
                {typeData.map((t, i) => (
                  <div key={t.label} className="flex items-center gap-3">
                    <div className="w-3 h-3 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
                    <div className="flex-1">
                      <div className="flex justify-between text-sm mb-1">
                        <span>{t.label}</span>
                        <div className="flex gap-3">
                          <Badge variant="outline" className="text-xs">{t.count} طلب</Badge>
                          <span className="font-mono text-gaming-green">${t.revenue.toFixed(2)}</span>
                        </div>
                      </div>
                      <div className="h-2 bg-muted rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-700"
                          style={{
                            width: `${(t.revenue / Math.max(...typeData.map((x) => x.revenue))) * 100}%`,
                            background: COLORS[i % COLORS.length],
                          }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Priced Orders */}
        <Card className="border-border/50 bg-card/80">
          <CardHeader>
            <CardTitle className="text-base">آخر الطلبات المسعّرة</CardTitle>
          </CardHeader>
          <CardContent>
            {pricedOrders.length === 0 ? (
              <p className="text-center py-6 text-muted-foreground text-sm">لا توجد طلبات بأسعار محددة بعد</p>
            ) : (
              <div className="space-y-2">
                {pricedOrders.slice(0, 8).map((o) => (
                  <div key={o.id} className="flex items-center justify-between py-2 border-b border-border/30 last:border-0">
                    <div>
                      <p className="text-sm font-medium">{o.services?.name || "خدمة"}</p>
                      <p className="text-xs text-muted-foreground">{new Date(o.created_at).toLocaleDateString("ar")}</p>
                    </div>
                    <div className="text-right space-y-0.5">
                      <p className="text-gaming-green font-mono font-bold">${(+o.final_price).toFixed(2)}</p>
                      <p className="text-xs text-muted-foreground">عمولة: ${(+o.commission_amount).toFixed(2)}</p>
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

export default ProfitDashboard;
