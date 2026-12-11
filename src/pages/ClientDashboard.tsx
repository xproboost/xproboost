import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import type { Database, Json } from "@/integrations/supabase/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { useCurrency } from "@/hooks/useCurrency";
import { toast } from "@/hooks/use-toast";
import { getPublicPaymentDetails } from "@/lib/paymentMethods";
import CurrencyToggle from "@/components/CurrencyToggle";
import { ShoppingCart, Clock, CheckCircle, XCircle, LogOut, Gamepad2, ArrowLeft, MessageCircle, Upload, type LucideIcon } from "lucide-react";
import xproLogo from "@/assets/xpro-logo.png";

type ClientOrderRow = Database["public"]["Tables"]["orders"]["Row"] & {
  packages: { name: string; game_id: string; games: { name: string } | null } | null;
  services: { name: string; unit_label: string | null; pricing_type: string } | null;
  payment_methods: {
    name: string;
    name_ar: string;
    details: Json;
    instructions: string | null;
    instructions_ar: string | null;
  } | null;
};

const statusConfig: Record<string, { label: string; color: string; icon: LucideIcon }> = {
  pending_payment: { label: "بانتظار الدفع", color: "bg-orange-500/20 text-orange-400", icon: Clock },
  new: { label: "جديد", color: "bg-blue-500/20 text-blue-400", icon: Clock },
  in_progress: { label: "قيد التنفيذ", color: "bg-yellow-500/20 text-yellow-400", icon: Clock },
  delivered: { label: "تم التسليم", color: "bg-purple-500/20 text-purple-400", icon: CheckCircle },
  completed: { label: "مكتمل", color: "bg-green-500/20 text-green-400", icon: CheckCircle },
  cancelled: { label: "ملغي", color: "bg-red-500/20 text-red-400", icon: XCircle },
};

const ClientDashboard = () => {
  const { user, signOut } = useAuth();
  const { format } = useCurrency();
  const [orders, setOrders] = useState<ClientOrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<Database["public"]["Tables"]["profiles"]["Row"] | null>(null);
  const [uploadingOrderId, setUploadingOrderId] = useState<string | null>(null);

  const fetchOrders = useCallback(async () => {
    if (!user) return;
    const { data: botUser, error: botUserError } = await supabase
      .from("bot_users")
      .select("id")
      .eq("linked_auth_user_id", user.id)
      .maybeSingle();
    if (botUserError) {
      toast({ title: "تعذر تحميل الحساب", description: botUserError.message, variant: "destructive" });
      setOrders([]);
      return;
    }
    if (!botUser) {
      setOrders([]);
      return;
    }

    const { data, error } = await supabase.from("orders")
      .select("*, packages(name, game_id, games:game_id(name)), services:service_id(name, unit_label, pricing_type), payment_methods(name, name_ar, details, instructions, instructions_ar)")
      .eq("bot_user_id", botUser.id)
      .order("created_at", { ascending: false });
    if (error) {
      toast({ title: "تعذر تحميل الطلبات", description: error.message, variant: "destructive" });
      setOrders([]);
      return;
    }
    setOrders((data || []) as ClientOrderRow[]);
  }, [user]);

  useEffect(() => {
    if (!user) return;

    const fetchData = async () => {
      const profileRes = await supabase.from("profiles").select("*").eq("user_id", user.id).maybeSingle();
      setProfile(profileRes.data);
      await fetchOrders();
      setLoading(false);
    };

    void fetchData();
  }, [user, fetchOrders]);

  const handlePaymentProofUpload = useCallback(async (orderId: string, file: File) => {
    if (!user || uploadingOrderId) return;
    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
    if (!allowedTypes.includes(file.type)) {
      toast({ title: "نوع ملف غير مدعوم", description: "ارفع صورة JPG أو PNG أو WEBP فقط.", variant: "destructive" });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast({ title: "حجم الملف كبير", description: "الحد الأقصى لإثبات الدفع 5 ميجابايت.", variant: "destructive" });
      return;
    }

    const extension = file.type === "image/jpeg" ? "jpg" : file.type === "image/png" ? "png" : "webp";
    const storagePath = `${orderId}/${crypto.randomUUID()}.${extension}`;
    setUploadingOrderId(orderId);
    let uploaded = false;
    let proofSubmissionAttempted = false;

    try {
      const { error: uploadError } = await supabase.storage
        .from("payment-proofs")
        .upload(storagePath, file, { contentType: file.type, upsert: false });
      if (uploadError) throw uploadError;
      uploaded = true;

      proofSubmissionAttempted = true;
      const { error: submitError } = await supabase.rpc("submit_order_payment_proof", {
        _order_id: orderId,
        _storage_path: storagePath,
      });
      if (submitError) throw submitError;

      toast({ title: "تم إرسال إثبات الدفع", description: "طلبك ما زال مخفيًا عن المعززين حتى تراجع الإدارة الدفع." });
      await fetchOrders();
    } catch (error: unknown) {
      let proofWasSaved = false;
      if (uploaded && proofSubmissionAttempted) {
        // A transport error can happen after Postgres committed the RPC. Verify before cleanup.
        const { data: orderState, error: verificationError } = await supabase
          .from("orders")
          .select("payment_proof_url")
          .eq("id", orderId)
          .maybeSingle();
        proofWasSaved = !verificationError && orderState?.payment_proof_url === storagePath;

        // Delete only after a successful read proves this upload was not attached.
        if (!verificationError && orderState && !proofWasSaved) {
          await supabase.storage.from("payment-proofs").remove([storagePath]).catch(() => undefined);
        }
      } else if (uploaded) {
        // The RPC was never attempted, so the uploaded object cannot be referenced by this request.
        await supabase.storage.from("payment-proofs").remove([storagePath]).catch(() => undefined);
      }

      if (proofWasSaved) {
        toast({ title: "تم إرسال إثبات الدفع", description: "تم التحقق من حفظ الإيصال. طلبك في انتظار مراجعة الإدارة." });
        await fetchOrders();
        return;
      }

      toast({
        title: uploaded && proofSubmissionAttempted ? "تعذر تأكيد نتيجة الإرسال" : "تعذر إرسال إثبات الدفع",
        description: uploaded && proofSubmissionAttempted
          ? "لم نتمكن من التأكد من حالة الإيصال. احتفظنا بالملف احتياطيًا؛ راجع طلباتك قبل إعادة الإرسال."
          : error instanceof Error ? error.message : "حدث خطأ غير متوقع. تواصل مع الدعم.",
        variant: "destructive",
      });
    } finally {
      setUploadingOrderId(null);
    }
  }, [user, uploadingOrderId, fetchOrders]);

  const stats = {
    total: orders.length,
    active: orders.filter(o => o.status === "in_progress" || o.status === "new").length,
    completed: orders.filter(o => o.status === "completed").length,
  };

  return (
    <div className="min-h-screen bg-background circuit-pattern" dir="rtl">
      {/* Header */}
      <nav className="sticky top-0 z-20 border-b border-border/30 bg-background/90 backdrop-blur-lg">
        <div className="max-w-6xl mx-auto flex items-center justify-between px-4 py-3">
          <Link to="/" className="flex items-center gap-2">
            <img src={xproLogo} alt="XproBOOST" className="h-9" />
          </Link>
          <div className="flex items-center gap-3">
            <CurrencyToggle />
            <span className="text-sm text-muted-foreground">{profile?.display_name || user?.email}</span>
            <Button variant="ghost" size="sm" onClick={signOut} className="text-muted-foreground hover:text-destructive">
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </nav>

      <div className="max-w-6xl mx-auto p-4 md:p-6 space-y-6">
        {/* Welcome */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className="font-display text-3xl font-bold">
            مرحباً، <span className="text-primary text-glow">{profile?.display_name || "عميلنا"}</span> 👋
          </h1>
          <p className="text-muted-foreground mt-1">تابع طلباتك واطلب خدمات جديدة</p>
        </motion.div>

        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { label: "إجمالي الطلبات", value: stats.total, icon: ShoppingCart, color: "text-primary" },
            { label: "طلبات نشطة", value: stats.active, icon: Clock, color: "text-yellow-400" },
            { label: "مكتملة", value: stats.completed, icon: CheckCircle, color: "text-green-400" },
          ].map((s, i) => (
            <motion.div key={s.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}>
              <Card className="glass-card border-glow">
                <CardContent className="flex items-center gap-4 p-4">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
                    <s.icon className={`h-6 w-6 ${s.color}`} />
                  </div>
                  <div>
                    <p className="text-2xl font-display font-bold">{s.value}</p>
                    <p className="text-sm text-muted-foreground">{s.label}</p>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>

        {/* Quick Actions */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <Card className="glass-card border-glow">
            <CardContent className="flex flex-col sm:flex-row items-center justify-between gap-4 p-6">
              <div>
                <h3 className="font-display text-xl font-bold">تريد تعزيز جديد؟</h3>
                <p className="text-muted-foreground text-sm">اختر اللعبة والباقة واطلب الآن</p>
              </div>
              <Button asChild className="glow-primary font-display">
                <Link to="/client/order">
                  طلب تعزيز جديد
                  <ArrowLeft className="h-4 w-4 mr-2" />
                </Link>
              </Button>
            </CardContent>
          </Card>
          <Card className="glass-card border-glow">
            <CardContent className="flex flex-col sm:flex-row items-center justify-between gap-4 p-6">
              <div>
                <h3 className="font-display text-xl font-bold">محادثاتك</h3>
                <p className="text-muted-foreground text-sm">تواصل مع فريق الدعم</p>
              </div>
              <Button asChild variant="outline" className="font-display border-primary/30 hover:bg-primary/10">
                <Link to="/client/chat">
                  <MessageCircle className="h-4 w-4 ml-2" />
                  فتح المحادثات
                </Link>
              </Button>
            </CardContent>
          </Card>
          <Card className="glass-card border-glow">
            <CardContent className="flex flex-col sm:flex-row items-center justify-between gap-4 p-6">
              <div>
                <h3 className="font-display text-xl font-bold">انضم إلى فريق Xpro BOOST</h3>
                <p className="text-muted-foreground text-sm">قدّم كـ Booster أو مسوّق أو موظف وتابع مراجعة طلبك</p>
              </div>
              <Button asChild variant="outline" className="font-display border-primary/30 hover:bg-primary/10">
                <Link to="/apply-role">تقديم طلب</Link>
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Orders */}
        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="font-display text-xl flex items-center gap-2">
              <ShoppingCart className="h-5 w-5 text-primary" />
              طلباتي
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex justify-center py-8">
                <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
              </div>
            ) : orders.length === 0 ? (
              <div className="text-center py-12">
                <Gamepad2 className="h-12 w-12 text-muted-foreground/30 mx-auto mb-3" />
                <p className="text-muted-foreground">لا توجد طلبات بعد</p>
                <Button asChild className="mt-4 glow-primary font-display" size="sm">
                  <Link to="/client/order">اطلب الآن</Link>
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                {orders.map((order, i) => {
                  const status = statusConfig[order.status] || statusConfig.new;
                  const StatusIcon = status.icon;
                  return (
                    <motion.div
                      key={order.id}
                      initial={{ opacity: 0, x: 10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.05 }}
                      className="rounded-lg border border-border/30 bg-secondary/30 p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <StatusIcon className="h-5 w-5 text-muted-foreground" />
                          <div>
                            <p className="font-medium text-sm">
                              {order.services?.name || order.packages?.name || "طلب"}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {order.packages?.games?.name} • {new Date(order.created_at).toLocaleDateString("ar")}
                              {order.services?.pricing_type !== "fixed" && order.quantity > 1 && (
                                <span className="text-primary mr-1">
                                  × {order.quantity} {order.services?.unit_label || ""}
                                </span>
                              )}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-display font-bold text-primary">{format(order.final_price)}</span>
                          <Badge variant="outline" className={status.color}>{status.label}</Badge>
                        </div>
                      </div>

                      {order.status === "pending_payment" && (
                        <div className="rounded-lg border border-border/40 bg-background/40 p-3 space-y-2">
                          {order.payment_methods && (
                            <>
                              <p className="text-sm font-semibold">
                                {order.payment_methods.name_ar || order.payment_methods.name}
                              </p>
                              {getPublicPaymentDetails(order.payment_methods.details).length > 0 && (
                                <div className="space-y-1 text-xs text-muted-foreground">
                                  {getPublicPaymentDetails(order.payment_methods.details).map(([key, label, value]) => (
                                    <p key={key}>{label}: <span className="font-semibold text-foreground">{value}</span></p>
                                  ))}
                                </div>
                              )}
                              {(order.payment_methods.instructions_ar || order.payment_methods.instructions) && (
                                <p className="text-xs text-muted-foreground">
                                  {order.payment_methods.instructions_ar || order.payment_methods.instructions}
                                </p>
                              )}
                            </>
                          )}
                          {order.payment_proof_url ? (
                            <p className="text-sm text-amber-500">تم إرسال إثبات الدفع — الطلب في انتظار مراجعة الإدارة.</p>
                          ) : (
                            <label className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90">
                              {uploadingOrderId === order.id ? (
                                <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                              ) : (
                                <Upload className="h-4 w-4" />
                              )}
                              {uploadingOrderId === order.id ? "جارٍ الرفع..." : "رفع إثبات الدفع"}
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                className="sr-only"
                                disabled={uploadingOrderId !== null}
                                onChange={(event) => {
                                  const file = event.target.files?.[0];
                                  if (file) void handlePaymentProofUpload(order.id, file);
                                  event.currentTarget.value = "";
                                }}
                              />
                            </label>
                          )}
                        </div>
                      )}
                    </motion.div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default ClientDashboard;
