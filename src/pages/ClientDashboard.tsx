import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { useCurrency } from "@/hooks/useCurrency";
import CurrencyToggle from "@/components/CurrencyToggle";
import { ShoppingCart, Clock, CheckCircle, XCircle, LogOut, Gamepad2, ArrowLeft, MessageCircle } from "lucide-react";
import xproLogo from "@/assets/xpro-logo.png";

const statusConfig: Record<string, { label: string; color: string; icon: any }> = {
  pending_payment: { label: "بانتظار الدفع", color: "bg-orange-500/20 text-orange-400", icon: Clock },
  new: { label: "جديد", color: "bg-blue-500/20 text-blue-400", icon: Clock },
  in_progress: { label: "قيد التنفيذ", color: "bg-yellow-500/20 text-yellow-400", icon: Clock },
  delivered: { label: "تم التسليم", color: "bg-purple-500/20 text-purple-400", icon: CheckCircle },
  completed: { label: "مكتمل", color: "bg-green-500/20 text-green-400", icon: CheckCircle },
  cancelled: { label: "ملغي", color: "bg-red-500/20 text-red-400", icon: XCircle },
};

const ClientDashboard = () => {
  const { user, signOut } = useAuth();
  const { format } = useCurrency();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<any>(null);

  useEffect(() => {
    if (!user) return;

    const fetchData = async () => {
      // First get profile
      const profileRes = await supabase.from("profiles").select("*").eq("user_id", user.id).single();
      setProfile(profileRes.data);

      // Find linked bot_user to filter orders
      const { data: botUser } = await supabase.from("bot_users").select("id").eq("linked_auth_user_id", user.id).single();
      
      if (botUser) {
        const ordersRes = await supabase.from("orders")
          .select("*, packages(name, game_id, games:game_id(name)), services:service_id(name, unit_label, pricing_type)")
          .eq("bot_user_id", botUser.id)
          .order("created_at", { ascending: false });
        setOrders(ordersRes.data || []);
      }
      setLoading(false);
    };

    fetchData();
  }, [user]);

  const stats = {
    total: orders.length,
    active: orders.filter(o => o.status === "in_progress" || o.status === "new").length,
    completed: orders.filter(o => o.status === "completed").length,
  };

  return (
    <div className="min-h-screen bg-background circuit-pattern" dir="rtl">
      {/* Header */}
      <nav className="sticky top-0 z-20 border-b border-border/30 bg-background/90 backdrop-blur-lg">
        <div className="max-w-6xl mx-auto flex items-center justify-between px-4 py-3">
          <Link to="/" className="flex items-center gap-2">
            <img src={xproLogo} alt="XproBOOST" className="h-9" />
          </Link>
          <div className="flex items-center gap-3">
            <CurrencyToggle />
            <span className="text-sm text-muted-foreground">{profile?.display_name || user?.email}</span>
            <Button variant="ghost" size="sm" onClick={signOut} className="text-muted-foreground hover:text-destructive">
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </nav>

      <div className="max-w-6xl mx-auto p-4 md:p-6 space-y-6">
        {/* Welcome */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className="font-display text-3xl font-bold">
            مرحباً، <span className="text-primary text-glow">{profile?.display_name || "عميلنا"}</span> 👋
          </h1>
          <p className="text-muted-foreground mt-1">تابع طلباتك واطلب خدمات جديدة</p>
        </motion.div>

        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { label: "إجمالي الطلبات", value: stats.total, icon: ShoppingCart, color: "text-primary" },
            { label: "طلبات نشطة", value: stats.active, icon: Clock, color: "text-yellow-400" },
            { label: "مكتملة", value: stats.completed, icon: CheckCircle, color: "text-green-400" },
          ].map((s, i) => (
            <motion.div key={s.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}>
              <Card className="glass-card border-glow">
                <CardContent className="flex items-center gap-4 p-4">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
                    <s.icon className={`h-6 w-6 ${s.color}`} />
                  </div>
                  <div>
                    <p className="text-2xl font-display font-bold">{s.value}</p>
                    <p className="text-sm text-muted-foreground">{s.label}</p>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>

        {/* Quick Actions */}
        <div className="grid sm:grid-cols-2 gap-4">
          <Card className="glass-card border-glow">
            <CardContent className="flex flex-col sm:flex-row items-center justify-between gap-4 p-6">
              <div>
                <h3 className="font-display text-xl font-bold">تريد تعزيز جديد؟</h3>
                <p className="text-muted-foreground text-sm">اختر اللعبة والباقة واطلب الآن</p>
              </div>
              <Button asChild className="glow-primary font-display">
                <Link to="/client/order">
                  طلب تعزيز جديد
                  <ArrowLeft className="h-4 w-4 mr-2" />
                </Link>
              </Button>
            </CardContent>
          </Card>
          <Card className="glass-card border-glow">
            <CardContent className="flex flex-col sm:flex-row items-center justify-between gap-4 p-6">
              <div>
                <h3 className="font-display text-xl font-bold">محادثاتك</h3>
                <p className="text-muted-foreground text-sm">تواصل مع فريق الدعم</p>
              </div>
              <Button asChild variant="outline" className="font-display border-primary/30 hover:bg-primary/10">
                <Link to="/client/chat">
                  <MessageCircle className="h-4 w-4 ml-2" />
                  فتح المحادثات
                </Link>
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Orders */}
        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="font-display text-xl flex items-center gap-2">
              <ShoppingCart className="h-5 w-5 text-primary" />
              طلباتي
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex justify-center py-8">
                <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
              </div>
            ) : orders.length === 0 ? (
              <div className="text-center py-12">
                <Gamepad2 className="h-12 w-12 text-muted-foreground/30 mx-auto mb-3" />
                <p className="text-muted-foreground">لا توجد طلبات بعد</p>
                <Button asChild className="mt-4 glow-primary font-display" size="sm">
                  <Link to="/client/order">اطلب الآن</Link>
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                {orders.map((order, i) => {
                  const status = statusConfig[order.status] || statusConfig.new;
                  const StatusIcon = status.icon;
                  return (
                    <motion.div
                      key={order.id}
                      initial={{ opacity: 0, x: 10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.05 }}
                      className="flex items-center justify-between rounded-lg border border-border/30 bg-secondary/30 p-4"
                    >
                      <div className="flex items-center gap-3">
                        <StatusIcon className="h-5 w-5 text-muted-foreground" />
                        <div>
                          <p className="font-medium text-sm">
                            {order.services?.name || order.packages?.name || "طلب"}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {order.packages?.games?.name} • {new Date(order.created_at).toLocaleDateString("ar")}
                            {order.services?.pricing_type !== "fixed" && order.quantity > 1 && (
                              <span className="text-primary mr-1">
                                × {order.quantity} {order.services?.unit_label || ""}
                              </span>
                            )}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-display font-bold text-primary">{format(order.final_price)}</span>
                        <Badge variant="outline" className={status.color}>{status.label}</Badge>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default ClientDashboard;
