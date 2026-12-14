import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import EmployeeLayout from "@/components/EmployeeLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { motion } from "framer-motion";
import { ShoppingCart, Clock, CheckCircle, Activity } from "lucide-react";
import type { LucideIcon } from "lucide-react";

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

type StatCardProps = { title: string; value: number; icon: LucideIcon; color: string; delay?: number };
const StatCard = ({ title, value, icon: Icon, color, delay = 0 }: StatCardProps) => (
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

type AssignedOrder = {
  id: string;
  status: string;
  created_at: string;
  updated_at: string;
  packages: { name: string; games: { name: string } | null } | null;
};

const EmployeeDashboard = () => {
  const { user } = useAuth();
  const [orders, setOrders] = useState<AssignedOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const fetchData = async () => {
      if (!user) { setLoading(false); return; }
      const { data, error } = await supabase
        .from("orders")
        .select("id, status, created_at, updated_at, packages(name, games:game_id(name))")
        .eq("assigned_employee_id", user.id)
        .order("created_at", { ascending: false });
      if (!active) return;
      setOrders((data || []) as AssignedOrder[]);
      setLoadError(error?.message || null);
      setLoading(false);
    };

    void fetchData();
    const channel = supabase
      .channel("employee-assigned-orders")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => void fetchData())
      .subscribe();

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [user?.id]);

  if (loading) {
    return (
      <EmployeeLayout>
        <div className="flex min-h-[60vh] items-center justify-center">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-primary border-t-transparent glow-primary" />
        </div>
      </EmployeeLayout>
    );
  }

  const activeOrders = orders.filter(order => order.status === "new" || order.status === "in_progress").length;
  const completedOrders = orders.filter(order => order.status === "completed").length;

  return (
    <EmployeeLayout>
      <div className="space-y-6">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className="font-display text-3xl font-bold">لوحة <span className="text-primary text-glow">الموظف</span></h1>
          <p className="text-muted-foreground mt-1">ملخص الطلبات المسندة إلى حسابك فقط.</p>
        </motion.div>

        {loadError && <p className="text-sm text-destructive">تعذر تحميل الطلبات: {loadError}</p>}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard title="الطلبات المسندة" value={orders.length} icon={ShoppingCart} color="text-primary" />
          <StatCard title="طلبات نشطة" value={activeOrders} icon={Clock} color="text-yellow-400" delay={0.05} />
          <StatCard title="طلبات مكتملة" value={completedOrders} icon={CheckCircle} color="text-green-400" delay={0.1} />
        </div>

        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="font-display text-lg flex items-center gap-2">
              <Activity className="h-5 w-5 text-primary" />
              أحدث المهام المسندة
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {orders.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">لا توجد مهام مسندة إليك حاليًا.</p>
            ) : (
              orders.slice(0, 8).map((order, index) => (
                <motion.div
                  key={order.id}
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.03 }}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border/30 bg-secondary/30 p-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium">طلب #{order.id.slice(0, 8).toUpperCase()}</p>
                    <p className="text-xs text-muted-foreground truncate">
                      {order.packages?.games?.name || "—"} • {order.packages?.name || "باقة"}
                    </p>
                  </div>
                  <Badge variant="outline" className={statusColors[order.status] || ""}>
                    {statusLabels[order.status] || order.status}
                  </Badge>
                </motion.div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </EmployeeLayout>
  );
};

export default EmployeeDashboard;
