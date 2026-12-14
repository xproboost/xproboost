import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "@/hooks/use-toast";
import { useCurrency } from "@/hooks/useCurrency";
import { UserCheck, Star, Image, Trash2, Loader2, Undo2, RefreshCw } from "lucide-react";
import { Dialog, DialogContent, DialogTrigger, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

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
  const [employees, setEmployees] = useState<Array<{ user_id: string; display_name: string }>>([]);
  const [ratings, setRatings] = useState<Record<string, number>>({});
  const [filter, setFilter] = useState("all");
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState("");
  const [cancelOrder, setCancelOrder] = useState<any>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [proofPreviewUrl, setProofPreviewUrl] = useState<string | null>(null);
  const [proofPreviewLoading, setProofPreviewLoading] = useState<string | null>(null);

  const openPaymentProof = async (order: any) => {
    if (!order?.payment_proof_url || proofPreviewLoading) return;
    setProofPreviewLoading(order.id);
    try {
      const storedValue = String(order.payment_proof_url);
      // Support legacy public URLs by extracting their object path; new records store paths directly.
      const publicUrlMatch = storedValue.match(/\/storage\/v1\/object\/(?:public|sign|authenticated)\/payment-proofs\/(.+)$/);
      const objectPath = publicUrlMatch ? decodeURIComponent(publicUrlMatch[1]) : storedValue;
      if (/^https?:\/\//i.test(objectPath)) {
        throw new Error("تعذر قراءة مسار الإيصال المخزن. يلزم مراجعة السجل القديم.");
      }
      const { data, error } = await supabase.storage
        .from("payment-proofs")
        .createSignedUrl(objectPath, 300);
      if (error || !data?.signedUrl) throw error || new Error("تعذر إنشاء رابط عرض آمن.");
      setProofPreviewUrl(data.signedUrl);
    } catch (error: any) {
      toast({ title: "تعذر عرض الإيصال", description: error?.message || "حدث خطأ غير متوقع.", variant: "destructive" });
    } finally {
      setProofPreviewLoading(null);
    }
  };

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    let query = supabase
      .from("orders")
      .select("*, bot_users!orders_bot_user_id_fkey(telegram_id, username, first_name), assigned_booster:bot_users!orders_assigned_booster_id_fkey(id, telegram_id, username, first_name), packages(name, price, games(name)), payment_methods(name_ar, icon)")
      .order("created_at", { ascending: false });

    if (filter !== "all") query = query.eq("status", filter);
    const { data, error } = await query;
    if (error) {
      setLoadError(error.message);
      toast({ title: "تعذر تحميل الطلبات", description: error.message, variant: "destructive" });
    } else {
      setOrders(data || []);
    }
    setLoading(false);
  }, [filter]);

  const fetchBoosters = useCallback(async () => {
    const { data, error } = await supabase.from("bot_users").select("id, username, first_name").eq("is_blocked", false).order("first_name");
    if (error) toast({ title: "تعذر تحميل قائمة المعززين", description: error.message, variant: "destructive" });
    else setBoosters(data || []);
  }, []);

  const fetchEmployees = useCallback(async () => {
    const { data, error } = await supabase.rpc("list_assignable_employees");
    if (error) toast({ title: "تعذر تحميل قائمة الموظفين", description: error.message, variant: "destructive" });
    else setEmployees(data || []);
  }, []);

  const fetchRatings = useCallback(async () => {
    const { data, error } = await supabase.from("booster_ratings").select("order_id, rating");
    if (error) {
      toast({ title: "تعذر تحميل التقييمات", description: error.message, variant: "destructive" });
      return;
    }
    const map: Record<string, number> = {};
    (data || []).forEach((r: any) => { map[r.order_id] = r.rating; });
    setRatings(map);
  }, []);

  useEffect(() => {
    void fetchOrders();
    void fetchBoosters();
    void fetchEmployees();
    void fetchRatings();
  }, [fetchOrders, fetchBoosters, fetchEmployees, fetchRatings]);

  useEffect(() => {
    setSearch(searchParams.get("search") ?? "");
  }, [searchParams]);

  const updateStatus = async (orderId: string, newStatus: string, clientTelegramId?: number, boosterTelegramId?: number) => {
    if (newStatus === "completed" || newStatus === "delivered") {
      toast({ title: "الإجراء غير متاح للإدارة", description: "المعزز يسلّم الطلب، والعميل يؤكد الاستلام عبر مسار التسوية المالية الذرية.", variant: "destructive" });
      return;
    }
    if (busyOrderId) return;
    setBusyOrderId(orderId);
    // Get order details for better notification context
    const { data: orderData } = await supabase
      .from("orders")
      .select("*, packages(name, games(name))")
      .eq("id", orderId)
      .single();

    const { error } = await supabase.from("orders").update({ status: newStatus }).eq("id", orderId);
    if (error) {
      setBusyOrderId(null);
      toast({ title: "خطأ", description: error.message, variant: "destructive" });
      return;
    }
    const statusMsg = statusLabels[newStatus] || newStatus;
    const notifications: Promise<any>[] = [];

    if (clientTelegramId) {
      // Custom message for payment confirmation
      let clientMsg = `📦 <b>تحديث طلبك</b>\n\nتم تغيير حالة طلبك إلى: <b>${statusMsg}</b>`;
      
      if (orderData?.status === "pending_payment" && newStatus === "new") {
        clientMsg = `✅ <b>تم تأكيد الدفع!</b>\n\n🎮 اللعبة: ${orderData.packages?.games?.name || "-"}\n📦 الباقة: ${orderData.packages?.name || "-"}\n\nجاري تعيين معزز لطلبك. سنخبرك فور البدء بالعمل! 🚀`;
      }
      
      notifications.push(
        supabase.functions.invoke("telegram-bot", {
          body: { action: "notify", telegram_id: clientTelegramId, message: clientMsg },
        })
      );
    }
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
    const notificationResults = await Promise.allSettled(notifications);
    setBusyOrderId(null);
    const failedNotifications = notificationResults.filter(r => r.status === "rejected" || (r.status === "fulfilled" && Boolean(r.value?.error))).length;
    toast({ title: "تم تحديث حالة الطلب", description: failedNotifications ? "تم تحديث الطلب، لكن تعذر إرسال بعض الإشعارات." : "تم تحديث الطلب وإرسال الإشعارات." });
    void fetchOrders();
  };

  const assignEmployee = async (orderId: string, employeeUserId: string) => {
    if (busyOrderId) return;
    setBusyOrderId(orderId);
    const { error } = await supabase.rpc("assign_employee_to_order", {
      p_order_id: orderId,
      p_employee_user_id: employeeUserId === "none" ? null : employeeUserId,
    });
    setBusyOrderId(null);
    if (error) {
      toast({ title: "تعذر إسناد الطلب", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "تم تحديث إسناد الموظف", description: "تم تسجيل عملية الإسناد في سجل المراجعة." });
    void fetchOrders();
  };

  const assignBooster = async (orderId: string, boosterId: string) => {
    if (busyOrderId) return;
    setBusyOrderId(orderId);
    // Get order and booster details for notifications
    const { data: orderData } = await supabase
      .from("orders")
      .select("*, bot_users!orders_bot_user_id_fkey(telegram_id, first_name), packages(name, games(name))")
      .eq("id", orderId)
      .single();

    const { data: boosterData } = await supabase
      .from("bot_users")
      .select("telegram_id, username, first_name")
      .eq("id", boosterId)
      .single();

    const { error } = await supabase
      .from("orders")
      .update({ assigned_booster_id: boosterId, status: "in_progress" })
      .eq("id", orderId);

    if (error) {
      setBusyOrderId(null);
      toast({ title: "خطأ", description: error.message, variant: "destructive" });
      return;
    }

    // Send notifications to both client and booster
    const notifications: Promise<any>[] = [];

    // Notify client about booster assignment
    if (orderData?.bot_users?.telegram_id) {
      const boosterName = boosterData?.username || boosterData?.first_name || "معزز محترف";
      notifications.push(
        supabase.functions.invoke("telegram-bot", {
          body: {
            action: "notify",
            telegram_id: orderData.bot_users.telegram_id,
            message: `🎯 <b>تم تعيين معزز لطلبك!</b>\n\n👤 المعزز: @${boosterName}\n🎮 اللعبة: ${orderData.packages?.games?.name || "-"}\n📦 الباقة: ${orderData.packages?.name || "-"}\n\n⚡ جاري العمل على طلبك الآن! سنخبرك عند الانتهاء.`,
          },
        })
      );
    }

    // Notify booster about assignment
    if (boosterData?.telegram_id) {
      notifications.push(
        supabase.functions.invoke("telegram-bot", {
          body: {
            action: "notify",
            telegram_id: boosterData.telegram_id,
            message: `⚡ <b>طلب جديد معيّن لك!</b>\n\n🎮 اللعبة: ${orderData?.packages?.games?.name || "-"}\n📦 الباقة: ${orderData?.packages?.name || "-"}\n💰 الربح: $${orderData?.booster_profit || 0}\n\n🚀 ابدأ العمل الآن!`,
          },
        })
      );
    }

    const notificationResults = await Promise.allSettled(notifications);
    setBusyOrderId(null);
    const failedNotifications = notificationResults.filter(r => r.status === "rejected" || (r.status === "fulfilled" && Boolean(r.value?.error))).length;
    toast({ title: "تم تعيين المعزز", description: failedNotifications ? "تم التعيين، لكن تعذر إرسال بعض الإشعارات." : "تم التعيين وإرسال الإشعارات." });
    void fetchOrders();
  };

  const handleCancelOrder = async () => {
    if (!cancelOrder) return;
    setCancelling(true);
    try {
      // 1. Update order status to cancelled
      const { error: updateErr } = await supabase.from("orders")
        .update({ status: "cancelled", notes: cancelOrder.notes ? `${cancelOrder.notes}\n❌ إلغاء: ${cancelReason}` : `❌ إلغاء: ${cancelReason}` })
        .eq("id", cancelOrder.id);
      if (updateErr) throw updateErr;

      // 3. Notify client via telegram
      const clientTgId = cancelOrder.bot_users?.telegram_id;
      if (clientTgId) {
        const refundText = "";
        const reasonText = cancelReason ? `\n📝 السبب: ${cancelReason}` : "";
        await supabase.functions.invoke("telegram-bot", {
          body: {
            action: "notify",
            telegram_id: clientTgId,
            message: `❌ <b>تم إلغاء طلبك</b>\n\n📦 ${cancelOrder.packages?.name || "طلب"}\n🎮 ${cancelOrder.packages?.games?.name || "-"}${reasonText}${refundText}\n\nللاستفسار تواصل مع الدعم.`,
          },
        });
      }

      // 4. Notify booster if assigned
      const boosterTgId = cancelOrder.assigned_booster?.telegram_id;
      if (boosterTgId) {
        await supabase.functions.invoke("telegram-bot", {
          body: {
            action: "notify",
            telegram_id: boosterTgId,
            message: `❌ <b>تم إلغاء الطلب</b>\n\n📦 ${cancelOrder.packages?.name || "طلب"}\n\nالطلب المعيّن إليك تم إلغاؤه من الإدارة.`,
          },
        });
      }

      toast({
        title: "تم الإلغاء",
        description: "تم إلغاء الطلب بدون تعديل رصيد المحفظة.",
      });
      setCancelOrder(null);
      setCancelReason("");
      fetchOrders();
    } catch (err: any) {
      toast({ title: "خطأ", description: err.message, variant: "destructive" });
    } finally {
      setCancelling(false);
    }
  };

  const normalizedSearch = search.trim().toLocaleLowerCase();
  const filteredOrders = normalizedSearch
    ? orders.filter((order) => {
        const searchable = [
          order.id,
          order.bot_users?.telegram_id,
          order.bot_users?.username,
          order.bot_users?.first_name,
          order.assigned_booster?.username,
          order.assigned_booster?.first_name,
          order.packages?.name,
          order.packages?.games?.name,
          order.status,
        ].filter(Boolean).join(" ").toLocaleLowerCase();
        return searchable.includes(normalizedSearch);
      })
    : orders;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-3xl font-bold">إدارة الطلبات</h1>
            <p className="text-muted-foreground">عرض وإدارة جميع طلبات التعزيز وتعيين المعززين</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
          <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="ابحث برقم الطلب أو العميل أو اللعبة..." className="w-full sm:w-64" />
          <Button variant="outline" onClick={() => void fetchOrders()} disabled={loading}><RefreshCw className={`h-4 w-4 ml-2 ${loading ? "animate-spin" : ""}`} /> تحديث</Button>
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
                  <TableHead>الموظف المسؤول</TableHead>
                  <TableHead>التقييم</TableHead>
                  <TableHead>التاريخ</TableHead>
                  <TableHead>إجراءات</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredOrders.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={12} className="text-center py-8 text-muted-foreground">
                      {search.trim() ? "لا توجد نتائج تطابق البحث" : "لا توجد طلبات"}
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredOrders.map((order) => (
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
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 text-xs gap-1"
                            disabled={proofPreviewLoading === order.id}
                            onClick={() => void openPaymentProof(order)}
                          >
                            {proofPreviewLoading === order.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Image className="h-3.5 w-3.5 text-primary" />
                            )}
                            عرض
                          </Button>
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
                        <Select
                          value={order.assigned_employee_id || "none"}
                          disabled={busyOrderId !== null}
                          onValueChange={(value) => void assignEmployee(order.id, value)}
                        >
                          <SelectTrigger className="w-36 h-8 text-xs">
                            <SelectValue placeholder="تعيين موظف" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">غير مسند</SelectItem>
                            {employees.map(employee => (
                              <SelectItem key={employee.user_id} value={employee.user_id}>{employee.display_name}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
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
                        <div className="flex gap-1 items-center">
                          <Select
                            value={order.status}
                            disabled={busyOrderId !== null}
                            onValueChange={(val) => void updateStatus(order.id, val, order.bot_users?.telegram_id, order.assigned_booster?.telegram_id)}
                          >
                            <SelectTrigger className="w-28 h-8 text-xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="pending_payment">بانتظار الدفع</SelectItem>
                              <SelectItem value="new">جديد</SelectItem>
                              <SelectItem value="in_progress">قيد التنفيذ</SelectItem>
                              <SelectItem value="cancelled">ملغي</SelectItem>
                            </SelectContent>
                          </Select>
                          {order.status !== "cancelled" && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-8 w-8 p-0 text-destructive hover:bg-destructive/10"
                              onClick={() => { setCancelOrder(order); setCancelReason(""); }}
                              title="إلغاء الطلب بدون استرداد"
                            >
                              <Undo2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {/* Private payment proof preview: signed URL expires after five minutes. */}
      <Dialog open={!!proofPreviewUrl} onOpenChange={(open) => { if (!open) setProofPreviewUrl(null); }}>
        <DialogContent className="max-w-lg">
          {proofPreviewUrl ? (
            <img src={proofPreviewUrl} alt="إثبات الدفع" className="w-full rounded-lg" />
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Cancel & Refund Dialog */}
      <Dialog open={!!cancelOrder} onOpenChange={(open) => { if (!open) setCancelOrder(null); }}>
        <DialogContent dir="rtl" className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <Trash2 className="h-5 w-5" />
              إلغاء الطلب بدون استرداد
            </DialogTitle>
            <DialogDescription>
              {cancelOrder && (
                <span>
                  هل تريد إلغاء طلب <strong>{cancelOrder.packages?.name}</strong> للعميل <strong>{cancelOrder.bot_users?.first_name || cancelOrder.bot_users?.username}</strong>؟
                </span>
              )}
            </DialogDescription>
          </DialogHeader>

          {cancelOrder && (
            <div className="space-y-4">
              <div className="rounded-lg border border-border/50 bg-muted/30 p-3 space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">الباقة:</span>
                  <span className="font-medium">{cancelOrder.packages?.name}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">اللعبة:</span>
                  <span>{cancelOrder.packages?.games?.name}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">المبلغ:</span>
                  <span className="font-display font-bold text-primary">{format(cancelOrder.final_price)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">الحالة الحالية:</span>
                  <Badge className={statusColors[cancelOrder.status]} variant="secondary">
                    {statusLabels[cancelOrder.status]}
                  </Badge>
                </div>
              </div>

              <div>
                <Label>سبب الإلغاء</Label>
                <Textarea
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="مثال: العميل طلب بالغلط / تم الاتفاق على الإلغاء..."
                  rows={2}
                />
              </div>

              <div className="flex items-center gap-3 rounded-lg border border-border/50 p-3">
                <Switch checked={false} disabled />
                <div>
                  <Label className="font-medium text-muted-foreground">الاسترداد للمحفظة غير متاح مؤقتًا</Label>
                  <p className="text-xs text-muted-foreground">
                    لن يتم تعديل رصيد المحفظة. سيتم تسجيل إلغاء الطلب فقط.
                  </p>
                </div>
              </div>
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setCancelOrder(null)} disabled={cancelling}>
              تراجع
            </Button>
            <Button variant="destructive" onClick={handleCancelOrder} disabled={cancelling}>
              {cancelling ? <Loader2 className="h-4 w-4 animate-spin ml-2" /> : <Trash2 className="h-4 w-4 ml-2" />}
              إلغاء الطلب فقط
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
};

export default Orders;
