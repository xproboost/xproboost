import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "@/hooks/use-toast";
import { useCurrency } from "@/hooks/useCurrency";
import { UserCheck, Star, Image } from "lucide-react";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

const statusColors: Record<string, string> = {
  pending_payment: "bg-orange-500/20 text-orange-400",
  new: "bg-blue-500/20 text-blue-400",
  in_progress: "bg-primary/20 text-primary",
  delivered: "bg-purple-500/20 text-purple-400",
  completed: "bg-gaming-green/20 text-gaming-green",
  cancelled: "bg-destructive/20 text-destructive",
};

const statusLabels: Record<string, string> = {
  pending_payment: "بانتظار الدفع",
  new: "جديد",
  in_progress: "قيد التنفيذ",
  delivered: "تم التسليم",
  completed: "مكتمل",
  cancelled: "ملغي",
};

const Orders = () => {
  const { format } = useCurrency();
  const [orders, setOrders] = useState<any[]>([]);
  const [boosters, setBoosters] = useState<any[]>([]);
  const [ratings, setRatings] = useState<Record<string, number>>({});
  const [filter, setFilter] = useState("all");

  const fetchOrders = async () => {
    let query = supabase
      .from("orders")
      .select("*, bot_users!orders_bot_user_id_fkey(telegram_id, username, first_name), assigned_booster:bot_users!orders_assigned_booster_id_fkey(id, telegram_id, username, first_name), packages(name, price, games(name)), payment_methods(name_ar, icon)")
      .order("created_at", { ascending: false });

    if (filter !== "all") query = query.eq("status", filter);
    const { data } = await query;
    setOrders(data || []);
  };

  const fetchBoosters = async () => {
    const { data } = await supabase.from("bot_users").select("id, username, first_name").eq("is_blocked", false).order("first_name");
    setBoosters(data || []);
  };

  const fetchRatings = async () => {
    const { data } = await supabase.from("booster_ratings").select("order_id, rating");
    const map: Record<string, number> = {};
    (data || []).forEach((r: any) => { map[r.order_id] = r.rating; });
    setRatings(map);
  };

  useEffect(() => {
    fetchOrders();
    fetchBoosters();
    fetchRatings();
  }, [filter]);

  const updateStatus = async (orderId: string, newStatus: string, clientTelegramId?: number, boosterTelegramId?: number) => {
    const { error } = await supabase.from("orders").update({ status: newStatus }).eq("id", orderId);
    if (error) {
      toast({ title: "خطأ", description: error.message, variant: "destructive" });
      return;
    }
    const statusMsg = statusLabels[newStatus] || newStatus;
    const notifications: Promise<any>[] = [];

    // Notify client
    if (clientTelegramId) {
      notifications.push(
        supabase.functions.invoke("telegram-bot", {
          body: { action: "notify", telegram_id: clientTelegramId, message: `📦 <b>تحديث طلبك</b>\n\nتم تغيير حالة طلبك إلى: <b>${statusMsg}</b>` },
        })
      );
    }
    // Notify booster
    if (boosterTelegramId) {
      const boosterMsgs: Record<string, string> = {
        in_progress: "⚡ <b>طلب جاري!</b>\n\nتم تفعيل الطلب المعيّن إليك. ابدأ العمل الآن!",
        completed: "✅ <b>تم إكمال الطلب!</b>\n\nتم تأكيد إكمال الطلب بنجاح. أحسنت! 💪",
        cancelled: "❌ <b>تم إلغاء الطلب</b>\n\nتم إلغاء الطلب المعيّن إليك.",
      };
      const msg = boosterMsgs[newStatus] || `📦 تم تحديث حالة الطلب إلى: <b>${statusMsg}</b>`;
      notifications.push(
        supabase.functions.invoke("telegram-bot", {
          body: { action: "notify", telegram_id: boosterTelegramId, message: msg },
        })
      );
    }
    await Promise.all(notifications);
    toast({ title: "تم التحديث", description: "تم تحديث الحالة وإرسال الإشعارات" });
    fetchOrders();
  };

  const assignBooster = async (orderId: string, boosterId: string) => {
    const { error } = await supabase
      .from("orders")
      .update({ assigned_booster_id: boosterId, status: "in_progress" })
      .eq("id", orderId);

    if (error) {
      toast({ title: "خطأ", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "تم التعيين", description: "تم تعيين المعزز وإرسال إشعار تلقائي" });
    fetchOrders();
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-3xl font-bold">إدارة الطلبات</h1>
            <p className="text-muted-foreground">عرض وإدارة جميع طلبات التعزيز وتعيين المعززين</p>
          </div>
          <Select value={filter} onValueChange={setFilter}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">الكل</SelectItem>
              <SelectItem value="pending_payment">بانتظار الدفع</SelectItem>
              <SelectItem value="new">جديد</SelectItem>
              <SelectItem value="in_progress">قيد التنفيذ</SelectItem>
              <SelectItem value="delivered">تم التسليم</SelectItem>
              <SelectItem value="completed">مكتمل</SelectItem>
              <SelectItem value="cancelled">ملغي</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <Card className="border-border/50 bg-card/80">
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>العميل</TableHead>
                  <TableHead>اللعبة</TableHead>
                  <TableHead>الباقة</TableHead>
                   <TableHead>السعر</TableHead>
                   <TableHead>الدفع</TableHead>
                   <TableHead>الإثبات</TableHead>
                   <TableHead>الحالة</TableHead>
                   <TableHead>المعزز</TableHead>
                   <TableHead>التقييم</TableHead>
                   <TableHead>التاريخ</TableHead>
                  <TableHead>تغيير الحالة</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={11} className="text-center py-8 text-muted-foreground">
                      لا توجد طلبات
                    </TableCell>
                  </TableRow>
                ) : (
                  orders.map((order) => (
                    <TableRow key={order.id}>
                      <TableCell>{order.bot_users?.first_name || order.bot_users?.username || "-"}</TableCell>
                      <TableCell>{order.packages?.games?.name || "-"}</TableCell>
                      <TableCell>{order.packages?.name || "-"}</TableCell>
                      <TableCell className="font-display">{format(order.final_price || order.packages?.price || 0)}</TableCell>
                      <TableCell>
                        {order.payment_methods ? (
                          <span className="text-xs">{order.payment_methods.icon} {order.payment_methods.name_ar}</span>
                        ) : <span className="text-xs text-muted-foreground">—</span>}
                      </TableCell>
                      <TableCell>
                        {order.payment_proof_url ? (
                          <Dialog>
                            <DialogTrigger asChild>
                              <Button size="sm" variant="ghost" className="h-7 text-xs gap-1">
                                <Image className="h-3.5 w-3.5 text-primary" />
                                عرض
                              </Button>
                            </DialogTrigger>
                            <DialogContent className="max-w-lg">
                              <img src={order.payment_proof_url} alt="إثبات الدفع" className="w-full rounded-lg" />
                            </DialogContent>
                          </Dialog>
                        ) : <span className="text-xs text-muted-foreground">—</span>}
                      </TableCell>
                      <TableCell>
                        <Badge className={statusColors[order.status] || ""} variant="secondary">
                          {statusLabels[order.status] || order.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {order.assigned_booster ? (
                          <Badge variant="outline" className="bg-gaming-green/10 text-gaming-green border-gaming-green/30">
                            <UserCheck className="h-3 w-3 ml-1" />
                            {order.assigned_booster.username || order.assigned_booster.first_name}
                          </Badge>
                        ) : (
                          <Select onValueChange={(val) => assignBooster(order.id, val)}>
                            <SelectTrigger className="w-32 h-8 text-xs border-dashed border-primary/30">
                              <SelectValue placeholder="تعيين معزز" />
                            </SelectTrigger>
                            <SelectContent>
                              {boosters.map(b => (
                                <SelectItem key={b.id} value={b.id}>
                                  {b.username || b.first_name || b.id.slice(0, 8)}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}
                      </TableCell>
                      <TableCell>
                        {ratings[order.id] ? (
                          <div className="flex items-center gap-1">
                            {Array.from({ length: ratings[order.id] }).map((_, i) => (
                              <Star key={i} className="h-3.5 w-3.5 fill-yellow-400 text-yellow-400" />
                            ))}
                            <span className="text-xs text-muted-foreground mr-1">({ratings[order.id]})</span>
                          </div>
                        ) : order.status === "completed" ? (
                          <span className="text-xs text-muted-foreground">بدون تقييم</span>
                        ) : (
                          <span className="text-xs text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {new Date(order.created_at).toLocaleDateString("ar")}
                      </TableCell>
                      <TableCell>
                        <Select
                          value={order.status}
                          onValueChange={(val) => updateStatus(order.id, val, order.bot_users?.telegram_id, order.assigned_booster?.telegram_id)}
                        >
                          <SelectTrigger className="w-32 h-8 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="pending_payment">بانتظار الدفع</SelectItem>
                            <SelectItem value="new">جديد (دفع مؤكد)</SelectItem>
                            <SelectItem value="in_progress">قيد التنفيذ</SelectItem>
                            <SelectItem value="delivered">تم التسليم</SelectItem>
                            <SelectItem value="completed">مكتمل</SelectItem>
                            <SelectItem value="cancelled">ملغي</SelectItem>
                          </SelectContent>
                        </Select>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default Orders;
