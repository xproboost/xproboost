import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import EmployeeLayout from "@/components/EmployeeLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Users, Search } from "lucide-react";

const EmployeeClients = () => {
  const [clients, setClients] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchClients = async () => {
      // Get bot_users with their order counts
      const { data: users } = await supabase
        .from("bot_users")
        .select("*")
        .order("created_at", { ascending: false });

      if (!users) { setLoading(false); return; }

      // Get order counts per user
      const { data: orders } = await supabase.from("orders").select("bot_user_id, status, final_price");

      const orderMap: Record<string, { total: number; active: number; totalSpent: number }> = {};
      (orders || []).forEach(o => {
        if (!orderMap[o.bot_user_id]) orderMap[o.bot_user_id] = { total: 0, active: 0, totalSpent: 0 };
        orderMap[o.bot_user_id].total++;
        if (o.status === "new" || o.status === "in_progress") orderMap[o.bot_user_id].active++;
        orderMap[o.bot_user_id].totalSpent += Number(o.final_price) || 0;
      });

      setClients(users.map(u => ({ ...u, orders: orderMap[u.id] || { total: 0, active: 0, totalSpent: 0 } })));
      setLoading(false);
    };
    fetchClients();
  }, []);

  const filtered = clients.filter(c => {
    const name = `${c.username || ""} ${c.first_name || ""} ${c.last_name || ""}`.toLowerCase();
    return name.includes(search.toLowerCase());
  });

  return (
    <EmployeeLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <h1 className="font-display text-2xl font-bold flex items-center gap-2">
            <Users className="h-6 w-6 text-primary" />
            العملاء ({filtered.length})
          </h1>
          <div className="relative w-64">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="بحث عن عميل..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pr-9 bg-secondary/50"
            />
          </div>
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
                    <TableHead>العميل</TableHead>
                    <TableHead>تلجرام ID</TableHead>
                    <TableHead>إجمالي الطلبات</TableHead>
                    <TableHead>طلبات نشطة</TableHead>
                    <TableHead>إجمالي الإنفاق</TableHead>
                    <TableHead>الحالة</TableHead>
                    <TableHead>تاريخ الانضمام</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center text-muted-foreground py-8">لا يوجد عملاء</TableCell>
                    </TableRow>
                  ) : filtered.map(c => (
                    <TableRow key={c.id}>
                      <TableCell className="font-medium">{c.username || c.first_name || "—"}</TableCell>
                      <TableCell className="text-muted-foreground font-mono text-xs">{c.telegram_id}</TableCell>
                      <TableCell className="font-display font-bold">{c.orders.total}</TableCell>
                      <TableCell>
                        {c.orders.active > 0 ? (
                          <Badge variant="outline" className="bg-yellow-500/20 text-yellow-400">{c.orders.active}</Badge>
                        ) : (
                          <span className="text-muted-foreground">0</span>
                        )}
                      </TableCell>
                      <TableCell className="font-display font-bold text-primary">${c.orders.totalSpent.toFixed(0)}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className={c.is_blocked ? "bg-red-500/20 text-red-400" : "bg-green-500/20 text-green-400"}>
                          {c.is_blocked ? "محظور" : "نشط"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground text-xs">{new Date(c.created_at).toLocaleDateString("ar")}</TableCell>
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

export default EmployeeClients;
