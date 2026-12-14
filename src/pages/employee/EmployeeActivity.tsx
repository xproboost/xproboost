import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import EmployeeLayout from "@/components/EmployeeLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Activity, ShoppingCart, Clock, CheckCircle } from "lucide-react";
import { motion } from "framer-motion";

const statusLabels: Record<string, string> = {
  new: "جديد",
  in_progress: "قيد التنفيذ",
  completed: "مكتمل",
  cancelled: "ملغي",
};
const statusColors: Record<string, string> = {
  new: "text-blue-400",
  in_progress: "text-yellow-400",
  completed: "text-green-400",
  cancelled: "text-red-400",
};

type ActivityOrder = {
  id: string;
  status: string;
  created_at: string;
  updated_at: string;
  packages: { name: string } | null;
};

const EmployeeActivity = () => {
  const { user } = useAuth();
  const [orders, setOrders] = useState<ActivityOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const fetchActivity = async () => {
      if (!user) { setLoading(false); return; }
      const { data, error } = await supabase
        .from("orders")
        .select("id, status, created_at, updated_at, packages(name)")
        .eq("assigned_employee_id", user.id)
        .order("updated_at", { ascending: false });
      if (!active) return;
      setOrders((data || []) as ActivityOrder[]);
      setLoadError(error?.message || null);
      setLoading(false);
    };

    void fetchActivity();
    const channel = supabase
      .channel("employee-assigned-activity")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => void fetchActivity())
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
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </div>
      </EmployeeLayout>
    );
  }

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayCount = orders.filter(order => new Date(order.created_at) >= todayStart).length;
  const activeCount = orders.filter(order => order.status === "new" || order.status === "in_progress").length;
  const completedCount = orders.filter(order => order.status === "completed").length;

  return (
    <EmployeeLayout>
      <div className="space-y-6">
        <h1 className="font-display text-2xl font-bold flex items-center gap-2">
          <Activity className="h-6 w-6 text-primary" />
          نشاط المهام المسندة
        </h1>
        <p className="text-sm text-muted-foreground">لا تتضمن هذه الصفحة النزاعات أو السحوبات أو النشاط العام لباقي المستخدمين.</p>
        {loadError && <p className="text-sm text-destructive">تعذر تحميل النشاط: {loadError}</p>}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { label: "مهام اليوم", value: todayCount, icon: ShoppingCart },
            { label: "مهام نشطة", value: activeCount, icon: Clock },
            { label: "مهام مكتملة", value: completedCount, icon: CheckCircle },
          ].map((stat, index) => (
            <motion.div key={stat.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.05 }}>
              <Card className="glass-card">
                <CardContent className="flex items-center gap-3 p-4">
                  <stat.icon className="h-5 w-5 text-primary" />
                  <div>
                    <p className="text-xl font-display font-bold">{stat.value}</p>
                    <p className="text-xs text-muted-foreground">{stat.label}</p>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>

        <Card className="glass-card">
          <CardHeader><CardTitle className="font-display text-lg">سجل تحديثات المهام</CardTitle></CardHeader>
          <CardContent>
            <div className="relative space-y-0">
              <div className="absolute right-[11px] top-2 bottom-2 w-px bg-border/50" />
              {orders.map((order, index) => (
                <motion.div
                  key={order.id}
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.02 }}
                  className="relative flex gap-4 py-3"
                >
                  <div className={`relative z-10 mt-1 h-[10px] w-[10px] rounded-full bg-primary ring-2 ring-background flex-shrink-0`} />
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm font-medium ${statusColors[order.status] || ""}`}>
                      {statusLabels[order.status] || order.status} — طلب #{order.id.slice(0, 8).toUpperCase()}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5 truncate">{order.packages?.name || "باقة"}</p>
                    <p className="text-[10px] text-muted-foreground/60 mt-1">
                      {new Date(order.updated_at).toLocaleString("ar", { dateStyle: "short", timeStyle: "short" })}
                    </p>
                  </div>
                </motion.div>
              ))}
              {orders.length === 0 && <p className="text-center text-muted-foreground py-8">لا توجد تحديثات على مهامك.</p>}
            </div>
          </CardContent>
        </Card>
      </div>
    </EmployeeLayout>
  );
};

export default EmployeeActivity;
