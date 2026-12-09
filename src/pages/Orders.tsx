import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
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
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";

type OrderRow = Database["public"]["Tables"]["orders"]["Row"];
type BotUserSummary = Pick<Database["public"]["Tables"]["bot_users"]["Row"], "telegram_id" | "username" | "first_name">;
type AssignedBoosterSummary = BotUserSummary & Pick<Database["public"]["Tables"]["bot_users"]["Row"], "id">;
type OrderView = OrderRow & {
  bot_users: BotUserSummary | null;
  assigned_booster: AssignedBoosterSummary | null;
  packages: { name: string; price: number; games: { name: string } | null } | null;
  payment_methods: { name_ar: string; icon: string | null } | null;
};
type BoosterOption = Pick<Database["public"]["Tables"]["bot_users"]["Row"], "id" | "username" | "first_name">;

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
  const [orders, setOrders] = useState<OrderView[]>([]);
  const [boosters, setBoosters] = useState<BoosterOption[]>([]);
  const [ratings, setRatings] = useState<Record<string, number>>({});
  const [filter, setFilter] = useState("all");
  const [cancelOrder, setCancelOrder] = useState<OrderView | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [proofPreviewUrl, setProofPreviewUrl] = useState<string | null>(null);
  const [proofPreviewLoading, setProofPreviewLoading] = useState<string | null>(null);

  const openPaymentProof = async (order: Pick<OrderRow, "id" | "payment_proof_url">) => {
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
    } catch (error: unknown) {
      toast({ title: "تعذر عرض الإيصال", description: error instanceof Error ? error.message : "حدث خطأ غير متوقع.", variant: "destructive" });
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
      setOrders((data || []) as OrderView[]);
    }
    setLoading(false);
  }, [filter]);

  const fetchBoosters = useCallback(async () => {
    const { data: verifiedRows, error: verificationError } = await supabase
      .from("kyc_verifications")
      .select("bot_user_id")
      .eq("status", "approved");
    if (verificationError) {
      toast({ title: "تعذر تحميل المعززين الموثقين", description: verificationError.message, variant: "destructive" });
      return;
    }
    const verifiedIds = (verifiedRows || []).map((row) => row.bot_user_id);
    if (!verifiedIds.length) {
      setBoosters([]);
      return;
    }

    const { data: candidates, error } = await supabase
      .from("bot_users")
      .select("id, username, first_name, linked_auth_user_id")
      .eq("user_type", "booster")
      .eq("is_blocked", false)
      .in("id", verifiedIds)
      .order("first_name");
    if (error) {
      toast({ title: "تعذر تحميل قائمة المعززين", description: error.message, variant: "destructive" });
      return;
    }

    const authIds = (candidates || [])
      .map((booster) => booster.linked_auth_user_id)
      .filter((userId): userId is string => Boolean(userId));
    if (!authIds.length) {
      setBoosters([]);
      return;
    }

    const { data: roleRows, error: rolesError } = await supabase
      .from("user_roles")
      .select("user_id")
      .eq("role", "booster")
      .in("user_id", authIds);
    if (rolesError) {
      toast({ title: "تعذر التحقق من صلاحيات المعززين", description: rolesError.message, variant: "destructive" });
      return;
    }
    const eligibleAuthIds = new Set((roleRows || []).map((row) => row.user_id));
    setBoosters((candidates || [])
      .filter((booster) => booster.linked_auth_user_id && eligibleAuthIds.has(booster.linked_auth_user_id))
      .map(({ id, username, first_name }) => ({ id, username, first_name })));
  }, []);

  const fetchRatings = useCallback(async () => {
    const { data, error } = await supabase.from("booster_ratings").select("order_id, rating");
    if (error) {
      toast({ title: "تعذر تحميل التقييمات", description: error.message, variant: "destructive" });
      return;
    }
    const map: Record<string, number> = {};
    (data || []).forEach((rating) => { map[rating.order_id] = rating.rating; });
    setRatings(map);
  }, []);

  useEffect(() => {
    void fetchOrders();
    void fetchBoosters();
    void fetchRatings();
  }, [fetchOrders, fetchBoosters, fetchRatings]);

  const updateStatus = async (orderId: string, newStatus: string, clientTelegramId?: number) => {
    if (newStatus !== "new") {
      toast({ title: "انتقال غير مسموح", description: "تأكيد الدفع فقط هو الذي ينقل الطلب من انتظار الدفع إلى الطلبات الجديدة.", variant: "destructive" });
      return;
    }
    if (busyOrderId) return;
    setBusyOrderId(orderId);
    try {
      const { data: orderData, error: loadError } = await supabase
        .from("orders")
        .select("*, packages(name, games(name))")
        .eq("id", orderId)
        .single();
      if (loadError) throw loadError;
      if (orderData.status !== "pending_payment" || !orderData.payment_proof_url) {
        throw new Error("لا يمكن تأكيد الدفع قبل رفع إثبات الدفع والتحقق منه.");
      }

      const { error } = await supabase.rpc("confirm_order_payment", { _order_id: orderId });
      if (error) throw error;

      if (clientTelegramId) {
        await supabase.functions.invoke("telegram-bot", {
          body: {
            action: "notify",
            telegram_id: clientTelegramId,
            message: `✅ <b>تم تأكيد الدفع!</b>\\n\\n🎮 اللعبة: ${orderData.packages?.games?.name || "-"}\\n📦 الباقة: ${orderData.packages?.name || "-"}\\n\\nتم نشر الطلب بعد مراجعة الإدارة، وسيتم تعيين معزز مؤهل.`,
          },
        });
      }

      toast({ title: "تم تأكيد الدفع", description: "أصبح الطلب متاحًا للتعيين بعد مراجعة إثبات الدفع." });
      void fetchOrders();
    } catch (error: unknown) {
      toast({ title: "تعذر تحديث الطلب", description: error instanceof Error ? error.message : "حدث خطأ غير متوقع.", variant: "destructive" });
    } finally {
      setBusyOrderId(null);
    }
  };

  const assignBooster = async (orderId: string, boosterId: string) => {
    if (busyOrderId) return;
    setBusyOrderId(orderId);
    try {
      const [{ data: orderData, error: orderError }, { data: boosterData, error: boosterError }] = await Promise.all([
        supabase
          .from("orders")
          .select("*, bot_users!orders_bot_user_id_fkey(telegram_id, first_name), packages(name, games(name))")
          .eq("id", orderId)
          .single(),
        supabase.from("bot_users").select("telegram_id, username, first_name").eq("id", boosterId).single(),
      ]);
      if (orderError) throw orderError;
      if (boosterError) throw boosterError;

      const { error } = await supabase.rpc("admin_assign_order_booster", {
        _order_id: orderId,
        _booster_id: boosterId,
      });
      if (error) throw error;

      const boosterName = boosterData?.username || boosterData?.first_name || "معزز محترف";
      const notifications: Promise<unknown>[] = [];
      if (orderData?.bot_users?.telegram_id) {
        notifications.push(supabase.functions.invoke("telegram-bot", {
          body: {
            action: "notify",
            telegram_id: orderData.bot_users.telegram_id,
            message: `🎯 <b>تم تعيين معزز لطلبك!</b>\\n\\n👤 المعزز: @${boosterName}\\n🎮 اللعبة: ${orderData.packages?.games?.name || "-"}\\n📦 الباقة: ${orderData.packages?.name || "-"}\\n\\nسيبدأ التنفيذ بعد تأكيد المعزز بدء العمل.`,
          },
        }));
      }
      if (boosterData?.telegram_id) {
        notifications.push(supabase.functions.invoke("telegram-bot", {
          body: {
            action: "notify",
            telegram_id: boosterData.telegram_id,
            message: `⚡ <b>تم تعيين طلب جديد لك!</b>\\n\\n🎮 اللعبة: ${orderData?.packages?.games?.name || "-"}\\n📦 الباقة: ${orderData?.packages?.name || "-"}\\n💰 مستحقك المتوقع: ${orderData?.booster_profit || 0}\\n\\nافتح طلباتي واضغط "بدء العمل" بعد مراجعة التفاصيل.`,
          },
        }));
      }

      const notificationResults = await Promise.allSettled(notifications);
      const failedNotifications = notificationResults.filter((result) =>
        result.status === "rejected" || (result.status === "fulfilled" && Boolean((result.value as { error?: unknown }).error))
      ).length;
      toast({
        title: "تم تعيين المعزز",
        description: failedNotifications ? "تم التعيين، لكن تعذر إرسال بعض الإشعارات." : "تم التعيين، والطلب ما زال جديدًا حتى يبدأ المعزز التنفيذ.",
      });
      void fetchOrders();
    } catch (error: unknown) {
      toast({ title: "تعذر تعيين المعزز", description: error instanceof Error ? error.message : "حدث خطأ غير متوقع.", variant: "destructive" });
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleCancelOrder = async () => {
    if (!cancelOrder) return;
    if (cancelOrder.status !== "pending_payment" || cancelOrder.payment_proof_url) {
      toast({ title: "الإلغاء غير متاح", description: "هذا الإجراء مخصص للطلبات التي لم يُرفع لها إثبات دفع فقط.", variant: "destructive" });
      return;
    }
    if (cancelReason.trim().length < 5) {
      toast({ title: "سبب الإلغاء مطلوب", description: "اكتب سببًا واضحًا لا يقل عن 5 أحرف.", variant: "destructive" });
      return;
    }

    setCancelling(true);
    try {
      const { error } = await supabase.rpc("cancel_unpaid_order", {
        _order_id: cancelOrder.id,
        _reason: cancelReason.trim(),
      });
      if (error) throw error;

      const clientTgId = cancelOrder.bot_users?.telegram_id;
      if (clientTgId) {
        await supabase.functions.invoke("telegram-bot", {
          body: {
            action: "notify",
            telegram_id: clientTgId,
            message: `❌ <b>تم إلغاء طلبك بعد مراجعة الإدارة</b>\\n\\n📦 ${cancelOrder.packages?.name || "طلب"}\\n🎮 ${cancelOrder.packages?.games?.name || "-"}\\n📝 السبب: ${cancelReason.trim()}\\n\\nتم التحقق من عدم وجود إثبات دفع لهذا الطلب.`,
          },
        });
      }

      toast({ title: "تم إلغاء الطلب", description: "تم إلغاء الطلب غير المدفوع وتسجيل سبب الإلغاء." });
      setCancelOrder(null);
      setCancelReason("");
      void fetchOrders();
    } catch (error: unknown) {
      toast({ title: "تعذر إلغاء الطلب", description: error instanceof Error ? error.message : "حدث خطأ غير متوقع.", variant: "destructive" });
    } finally {
      setCancelling(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-3xl font-bold">إدارة الطلبات</h1>
            <p className="text-muted-foreground">عرض وإدارة جميع طلبات التعزيز وتعيين المعززين</p>
          </div>
          <div className="flex items-center gap-2">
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
                  <TableHead>التقييم</TableHead>
                  <TableHead>التاريخ</TableHead>
                  <TableHead>إجراءات</TableHead>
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
                        ) : order.status === "new" ? (
                          <Select onValueChange={(val) => void assignBooster(order.id, val)} disabled={busyOrderId !== null}>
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
                        ) : <span className="text-xs text-muted-foreground">بانتظار تأكيد الدفع</span>}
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
                          {order.status === "pending_payment" && order.payment_proof_url ? (
                            <Button
                              size="sm"
                              variant="default"
                              className="h-8 text-xs"
                              disabled={busyOrderId !== null}
                              onClick={() => void updateStatus(order.id, "new", order.bot_users?.telegram_id)}
                            >
                              تأكيد الدفع
                            </Button>
                          ) : order.status === "pending_payment" ? (
                            <span className="text-xs text-muted-foreground">بانتظار إثبات الدفع</span>
                          ) : (
                            <Badge className={statusColors[order.status] || ""} variant="secondary">
                              {statusLabels[order.status] || order.status}
                            </Badge>
                          )}
                          {order.status === "pending_payment" && !order.payment_proof_url && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-8 w-8 p-0 text-destructive hover:bg-destructive/10"
                              disabled={busyOrderId !== null}
                              onClick={() => { setCancelOrder(order); setCancelReason(""); }}
                              title="إلغاء طلب غير مدفوع بعد المراجعة"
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
                  placeholder="اكتب سببًا واضحًا وتأكد من عدم استلام أي دفعة..."
                  rows={2}
                />
              </div>

              <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-sm">
                <p className="font-medium">هذا الإجراء مخصص للطلبات غير المدفوعة فقط.</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  لا يمكن إلغاء طلب له إثبات دفع أو حالة مدفوعة من هذه الشاشة. الاسترداد يحتاج مسارًا ماليًا مستقلًا.
                </p>
              </div>
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setCancelOrder(null)} disabled={cancelling}>
              تراجع
            </Button>
            <Button variant="destructive" onClick={handleCancelOrder} disabled={cancelling || cancelReason.trim().length < 5}>
              {cancelling ? <Loader2 className="h-4 w-4 animate-spin ml-2" /> : <Trash2 className="h-4 w-4 ml-2" />}
              إلغاء الطلب غير المدفوع
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
};

export default Orders;
