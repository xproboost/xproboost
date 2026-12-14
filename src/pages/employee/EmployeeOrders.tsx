import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import EmployeeLayout from "@/components/EmployeeLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ShoppingCart } from "lucide-react";

const statusLabels: Record<string, string> = { new: "جديد", in_progress: "قيد التنفيذ", completed: "مكتمل", cancelled: "ملغي" };
const statusColors: Record<string, string> = { new: "bg-blue-500/20 text-blue-400", in_progress: "bg-yellow-500/20 text-yellow-400", completed: "bg-green-500/20 text-green-400", cancelled: "bg-red-500/20 text-red-400" };

const EmployeeOrders = () => {
  const { user } = useAuth();
  const [orders, setOrders] = useState<any[]>([]);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const fetchOrders = async () => {
      if (!user) { setLoading(false); return; }
      setLoading(true);
      const baseQuery = supabase
        .from("orders")
        .select("id, status, created_at, package_id, packages(name, games:game_id(name))")
        .eq("assigned_employee_id", user.id)
        .order("created_at", { ascending: false });
      const { data, error } = filter === "all"
        ? await baseQuery
        : await baseQuery.eq("status", filter);
      if (!active) return;
      setOrders(data || []);
      setLoadError(error?.message || null);
      setLoading(false);
    };
    void fetchOrders();
    return () => { active = false; };
  }, [filter, user?.id]);

  return (
    <EmployeeLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold flex items-center gap-2">
              <ShoppingCart className="h-6 w-6 text-primary" />
              طلباتي المسندة
            </h1>
            <p className="text-sm text-muted-foreground mt-1">تظهر هنا الطلبات المسندة إلى حسابك فقط.</p>
          </div>
          <Select value={filter} onValueChange={setFilter}>
            <SelectTrigger className="w-40 bg-secondary/50"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">الكل</SelectItem>
              <SelectItem value="new">جديد</SelectItem>
              <SelectItem value="in_progress">قيد التنفيذ</SelectItem>
              <SelectItem value="completed">مكتمل</SelectItem>
              <SelectItem value="cancelled">ملغي</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <Card className="glass-card">
          <CardContent className="p-0">
            {loading ? (
              <div className="flex justify-center py-12"><div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" /></div>
            ) : loadError ? (
              <p className="text-center text-destructive py-8">تعذر تحميل الطلبات المسندة. {loadError}</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>رقم الطلب</TableHead>
                    <TableHead>اللعبة</TableHead>
                    <TableHead>الباقة</TableHead>
                    <TableHead>الحالة</TableHead>
                    <TableHead>التاريخ</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {orders.length === 0 ? (
                    <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-8">لا توجد طلبات مسندة إليك حاليًا</TableCell></TableRow>
                  ) : orders.map(order => (
                    <TableRow key={order.id}>
                      <TableCell className="font-mono text-xs">{order.id.slice(0, 8).toUpperCase()}</TableCell>
                      <TableCell>{order.packages?.games?.name || "—"}</TableCell>
                      <TableCell>{order.packages?.name || "—"}</TableCell>
                      <TableCell><Badge variant="outline" className={statusColors[order.status] || ""}>{statusLabels[order.status] || order.status}</Badge></TableCell>
                      <TableCell className="text-muted-foreground text-xs">{new Date(order.created_at).toLocaleDateString("ar")}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </EmployeeLayout>
  );
};

export default EmployeeOrders;
