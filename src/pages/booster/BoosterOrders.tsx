import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import BoosterLayout from "@/components/BoosterLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/hooks/use-toast";
import { Loader2, ShoppingCart, Play } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

type BoosterOrderRow = Database["public"]["Functions"]["get_booster_assigned_orders"]["Returns"][number];
type BoosterOrder = BoosterOrderRow & {
  packages: { name: string; game_id: string; games: { name: string } };
  bot_users: { username: string; first_name: string; telegram_id: number };
};

const statusLabels: Record<string, string> = {
  new: "جديد", in_progress: "قيد التنفيذ", completed: "مكتمل", cancelled: "ملغي",
};
const statusColors: Record<string, string> = {
  new: "bg-blue-500/20 text-blue-400",
  in_progress: "bg-yellow-500/20 text-yellow-400",
  completed: "bg-gaming-green/20 text-gaming-green",
  cancelled: "bg-destructive/20 text-destructive",
};

const BoosterOrders = () => {
  const [orders, setOrders] = useState<BoosterOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState<string | null>(null);
  const [tab, setTab] = useState("all");
  const filtered = orders.filter((order) => tab === "all" || order.status === tab);

  const fetchOrders = async () => {
    const { data, error } = await supabase.rpc("get_booster_assigned_orders");
    if (error) {
      toast({ title: "تعذر تحميل الطلبات", description: error.message, variant: "destructive" });
      setLoading(false);
      return;
    }
    const mapped: BoosterOrder[] = (data || []).map((order) => ({
      ...order,
      packages: { name: order.package_name, game_id: order.game_id, games: { name: order.game_name } },
      bot_users: {
        username: order.client_username,
        first_name: order.client_first_name,
        telegram_id: order.client_telegram_id,
      },
    }));
    mapped.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    setOrders(mapped);
    setLoading(false);
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  const updateOrderStatus = async (order: BoosterOrder, newStatus: string) => {
    if (newStatus !== "in_progress" || order.status !== "new") {
      toast({ title: "الإجراء غير متاح", description: "بدء العمل فقط متاح للطلب المعيّن لك. الإكمال المالي ينتظر التسوية الذرية.", variant: "destructive" });
      return;
    }
    setUpdating(order.id);
    try {
      const { error } = await supabase.rpc("start_assigned_order", { _order_id: order.id });
      if (error) throw error;

      const telegramId = order.bot_users?.telegram_id;
      if (telegramId) {
        await supabase.functions.invoke("telegram-bot", {
          body: {
            action: "notify",
            telegram_id: telegramId,
            message: `⚡ <b>بدأ المعزز العمل على طلبك!</b>\n\n📦 ${order.packages?.name || "باقة"}\n🎮 ${order.packages?.games?.name || ""}\n\nسيتم إعلامك عند التسليم.`,
          },
        });
      }

      toast({ title: "تم بدء العمل", description: "تم تسجيل بدء التنفيذ وإشعار العميل." });
      void fetchOrders();
    } catch (error: unknown) {
      toast({ title: "تعذر بدء العمل", description: error instanceof Error ? error.message : "حدث خطأ غير متوقع.", variant: "destructive" });
    } finally {
      setUpdating(null);
    }
  };

  return (
    <BoosterLayout>
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-3xl font-bold flex items-center gap-2">
            <ShoppingCart className="h-7 w-7 text-primary" />
            طلباتي
          </h1>
          <p className="text-muted-foreground">عرض وتتبع وتحديث حالة الطلبات</p>
        </div>

        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="all">الكل ({orders.length})</TabsTrigger>
            <TabsTrigger value="new">جديد</TabsTrigger>
            <TabsTrigger value="in_progress">قيد التنفيذ</TabsTrigger>
            <TabsTrigger value="completed">مكتمل</TabsTrigger>
          </TabsList>
        </Tabs>

        <Card className="border-border/50 bg-card/80">
          <CardContent className="p-0">
            {loading ? (
              <div className="flex justify-center py-16">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>الباقة</TableHead>
                    <TableHead>اللعبة</TableHead>
                    <TableHead>العميل</TableHead>
                    <TableHead>الربح</TableHead>
                    <TableHead>الحالة</TableHead>
                    <TableHead>التاريخ</TableHead>
                    <TableHead>إجراءات</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                        لا توجد طلبات
                      </TableCell>
                    </TableRow>
                  ) : (
                    filtered.map((order) => (
                      <TableRow key={order.id}>
                        <TableCell className="font-medium">{order.packages?.name}</TableCell>
                        <TableCell>{order.packages?.games?.name}</TableCell>
                        <TableCell>{order.bot_users?.username || order.bot_users?.first_name || "-"}</TableCell>
                        <TableCell className="font-display font-bold text-gaming-green">${order.booster_profit || 0}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className={statusColors[order.status]}>
                            {statusLabels[order.status]}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {new Date(order.created_at).toLocaleDateString("ar")}
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-1">
                            {order.status === "new" && (
                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <Button size="sm" variant="outline" className="h-8 text-xs border-yellow-500/30 text-yellow-400 hover:bg-yellow-500/10" disabled={updating === order.id}>
                                    {updating === order.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Play className="h-3 w-3 ml-1" />}
                                    بدء العمل
                                  </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent dir="rtl">
                                  <AlertDialogHeader>
                                    <AlertDialogTitle>تأكيد بدء العمل</AlertDialogTitle>
                                    <AlertDialogDescription>
                                      هل تريد بدء العمل على طلب <strong>{order.packages?.name}</strong>؟
                                      سيتم إشعار العميل تلقائياً.
                                    </AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel>إلغاء</AlertDialogCancel>
                                    <AlertDialogAction onClick={() => updateOrderStatus(order, "in_progress")}>
                                      ⚡ بدء العمل
                                    </AlertDialogAction>
                                  </AlertDialogFooter>
                                </AlertDialogContent>
                              </AlertDialog>
                            )}
                            {order.status === "in_progress" && (
                              <span className="text-xs text-muted-foreground" title="يتم تفعيل الإكمال بعد ربط دفتر الأرباح الذري">
                                الإكمال المالي قيد التجهيز
                              </span>
                            )}
                            {(order.status === "completed" || order.status === "cancelled") && (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </BoosterLayout>
  );
};

export default BoosterOrders;
