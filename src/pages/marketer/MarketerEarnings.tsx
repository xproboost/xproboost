import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import MarketerLayout from "@/components/MarketerLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { motion } from "framer-motion";
import { useCurrency } from "@/hooks/useCurrency";
import { DollarSign, Loader2, TrendingUp, Wallet } from "lucide-react";

const MarketerEarnings = () => {
  const { user } = useAuth();
  const { format } = useCurrency();
  const [loading, setLoading] = useState(true);
  const [earnings, setEarnings] = useState<any[]>([]);

  useEffect(() => {
    if (!user) return;
    const load = async () => {
      const { data: botUser } = await supabase
        .from("bot_users")
        .select("id")
        .eq("linked_auth_user_id", user.id)
        .single();

      if (botUser) {
        const { data } = await supabase
          .from("referral_earnings")
          .select("*, orders:order_id(final_price, packages(name, games:game_id(name)))")
          .eq("referrer_bot_user_id", botUser.id)
          .order("created_at", { ascending: false });
        setEarnings(data || []);
      }
      setLoading(false);
    };
    load();
  }, [user]);

  const totalEarnings = earnings.reduce((s, e) => s + (e.amount || 0), 0);
  const thisMonth = earnings.filter(e => {
    const d = new Date(e.created_at);
    const now = new Date();
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  }).reduce((s, e) => s + (e.amount || 0), 0);

  if (loading) {
    return (
      <MarketerLayout>
        <div className="flex items-center justify-center min-h-[60vh]">
          <Loader2 className="h-10 w-10 animate-spin text-primary" />
        </div>
      </MarketerLayout>
    );
  }

  return (
    <MarketerLayout>
      <div className="space-y-6">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className="font-display text-3xl font-bold flex items-center gap-2">
            <DollarSign className="h-7 w-7 text-gaming-green" />
            أرباحي
          </h1>
          <p className="text-muted-foreground mt-1">سجل الأرباح التفصيلي من كل إحالة وطلب</p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="glass-card border-glow">
            <CardContent className="flex items-center gap-4 p-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gaming-green/10">
                <Wallet className="h-6 w-6 text-gaming-green" />
              </div>
              <div>
                <p className="text-2xl font-display font-bold">{format(totalEarnings)}</p>
                <p className="text-sm text-muted-foreground">إجمالي الأرباح</p>
              </div>
            </CardContent>
          </Card>
          <Card className="glass-card border-glow">
            <CardContent className="flex items-center gap-4 p-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
                <TrendingUp className="h-6 w-6 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-display font-bold">{format(thisMonth)}</p>
                <p className="text-sm text-muted-foreground">أرباح هذا الشهر</p>
              </div>
            </CardContent>
          </Card>
          <Card className="glass-card border-glow">
            <CardContent className="flex items-center gap-4 p-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-purple-500/10">
                <DollarSign className="h-6 w-6 text-purple-400" />
              </div>
              <div>
                <p className="text-2xl font-display font-bold">{earnings.length}</p>
                <p className="text-sm text-muted-foreground">عدد العمليات</p>
              </div>
            </CardContent>
          </Card>
        </div>

        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="font-display text-xl">سجل الأرباح التفصيلي</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>المصدر</TableHead>
                  <TableHead>التفاصيل</TableHead>
                  <TableHead>النسبة</TableHead>
                  <TableHead>المبلغ</TableHead>
                  <TableHead>التاريخ</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {earnings.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-12 text-muted-foreground">
                      <DollarSign className="h-10 w-10 mx-auto mb-2 opacity-30" />
                      لا توجد أرباح بعد
                    </TableCell>
                  </TableRow>
                ) : (
                  earnings.map((e, i) => (
                    <motion.tr
                      key={e.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: i * 0.03 }}
                      className="border-b border-border/30"
                    >
                      <TableCell>
                        <Badge variant="outline" className={e.source_type === "order" ? "bg-blue-500/10 text-blue-400" : "bg-purple-500/10 text-purple-400"}>
                          {e.source_type === "order" ? "📦 طلب" : "🏪 حساب"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm">
                        {e.orders?.packages?.name || "-"}
                        {e.orders?.packages?.games?.name && (
                          <span className="text-muted-foreground mr-1">({e.orders.packages.games.name})</span>
                        )}
                      </TableCell>
                      <TableCell>{e.commission_rate}%</TableCell>
                      <TableCell className="font-display font-bold text-gaming-green">{format(e.amount)}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {new Date(e.created_at).toLocaleDateString("ar")}
                      </TableCell>
                    </motion.tr>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </MarketerLayout>
  );
};

export default MarketerEarnings;
