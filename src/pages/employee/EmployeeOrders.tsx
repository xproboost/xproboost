import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import EmployeeLayout from "@/components/EmployeeLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ShoppingCart } from "lucide-react";

const statusLabels: Record<string, string> = { new: "جديد", in_progress: "قيد التنفيذ", completed: "مكتمل", cancelled: "ملغي" };
const statusColors: Record<string, string> = { new: "bg-blue-500/20 text-blue-400", in_progress: "bg-yellow-500/20 text-yellow-400", completed: "bg-green-500/20 text-green-400", cancelled: "bg-red-500/20 text-red-400" };

const EmployeeOrders = () => {
  const [orders, setOrders] = useState<any[]>([]);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);

  const fetchOrders = async () => {
    let query = supabase.from("orders").select("*, bot_users!orders_bot_user_id_fkey(username, first_name, telegram_id), packages(name, games:game_id(name))").order("created_at", { ascending: false });
    if (filter !== "all") query = query.eq("status", filter);
    const { data } = await query;
    setOrders(data || []);
    setLoading(false);
  };

  useEffect(() => { fetchOrders(); }, [filter]);

  return (
    <EmployeeLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <h1 className="font-display text-2xl font-bold flex items-center gap-2">
            <ShoppingCart className="h-6 w-6 text-primary" />
            متابعة الطلبات
          </h1>
          <Select value={filter} onValueChange={setFilter}>
            <SelectTrigger className="w-40 bg-secondary/50">
              <SelectValue />
            </SelectTrigger>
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
              <div className="flex justify-center py-12">
                <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>المستخدم</TableHead>
                    <TableHead>اللعبة</TableHead>
                    <TableHead>الباقة</TableHead>
                    <TableHead>السعر</TableHead>
                    <TableHead>الحالة</TableHead>
                    <TableHead>التاريخ</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {orders.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-muted-foreground py-8">لا توجد طلبات</TableCell>
                    </TableRow>
                  ) : orders.map(order => (
                    <TableRow key={order.id}>
                      <TableCell className="font-medium">{order.bot_users?.username || order.bot_users?.first_name || "—"}</TableCell>
                      <TableCell>{order.packages?.games?.name || "—"}</TableCell>
                      <TableCell>{order.packages?.name || "—"}</TableCell>
                      <TableCell className="font-display font-bold text-primary">${order.final_price}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className={statusColors[order.status] || ""}>{statusLabels[order.status] || order.status}</Badge>
                      </TableCell>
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
