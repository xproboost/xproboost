import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import { Wallet, ArrowDownCircle, ArrowUpCircle, DollarSign, Clock, CheckCircle, XCircle, RefreshCw, Gift, Plus, Search, ShieldAlert } from "lucide-react";
import { useCurrency } from "@/hooks/useCurrency";

const statusConfig: Record<string, { label: string; color: string; icon: typeof Clock }> = {
  pending: { label: "قيد الانتظار", color: "bg-gaming-orange/20 text-gaming-orange", icon: Clock },
  approved: { label: "تمت الموافقة", color: "bg-gaming-green/20 text-gaming-green", icon: CheckCircle },
  rejected: { label: "مرفوض", color: "bg-destructive/20 text-destructive", icon: XCircle },
  processing: { label: "جاري التحويل", color: "bg-primary/20 text-primary", icon: RefreshCw },
};

const WalletPage = () => {
  const { format } = useCurrency();
  const [wallets, setWallets] = useState<any[]>([]);
  const [withdrawals, setWithdrawals] = useState<any[]>([]);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [selectedRequest, setSelectedRequest] = useState<any>(null);
  const [adminNote, setAdminNote] = useState("");

  // Top-up state
  const [topUpOpen, setTopUpOpen] = useState(false);
  const [topUpAmount, setTopUpAmount] = useState("");
  const [topUpReason, setTopUpReason] = useState("");
  const [topUpSearch, setTopUpSearch] = useState("");
  const [topUpUsers, setTopUpUsers] = useState<any[]>([]);
  const [topUpSelectedUser, setTopUpSelectedUser] = useState<any>(null);
  const [topUpLoading, setTopUpLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [walletsRes, withdrawalsRes] = await Promise.all([
        supabase.from("wallets").select("*, bot_users(username, first_name, telegram_id)").order("balance", { ascending: false }),
        (() => {
          let q = supabase.from("withdraw_requests")
            .select("*, bot_users(username, first_name, telegram_id), wallets(balance)")
            .order("created_at", { ascending: false });
          if (filter !== "all") q = q.eq("status", filter);
          return q;
        })(),
      ]);
      if (walletsRes.error) throw walletsRes.error;
      if (withdrawalsRes.error) throw withdrawalsRes.error;
      setWallets(walletsRes.data || []);
      setWithdrawals(withdrawalsRes.data || []);
    } catch (error: any) {
      setLoadError(error?.message || "تعذر تحميل بيانات المحفظة");
      toast({ title: "تعذر تحميل بيانات المحفظة", description: error?.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => { void fetchData(); }, [fetchData]);

  useEffect(() => {
    const ch = supabase
      .channel("wallet-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "wallets" }, () => void fetchData())
      .on("postgres_changes", { event: "*", schema: "public", table: "withdraw_requests" }, () => void fetchData())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [fetchData]);

  // Search users for top-up
  useEffect(() => {
    if (!topUpOpen) return;
    const fetchUsers = async () => {
      let q = supabase.from("bot_users").select("id, telegram_id, username, first_name, user_type").order("created_at", { ascending: false }).limit(20);
      if (topUpSearch.trim()) {
        q = supabase.from("bot_users").select("id, telegram_id, username, first_name, user_type")
          .or(`username.ilike.%${topUpSearch}%,first_name.ilike.%${topUpSearch}%`)
          .limit(20);
      }
      const { data } = await q;
      setTopUpUsers(data || []);
    };
    fetchUsers();
  }, [topUpOpen, topUpSearch]);

  const syncWallets = async () => {
    toast({
      title: "المزامنة المالية متوقفة للحماية",
      description: "المزامنة الحالية تعيد احتساب الرصيد من الطلبات وتستبدل الرصيد الحالي، وقد تمحو الشحنات اليدوية أو التسويات. يلزم سجل معاملات قبل إعادة تفعيلها.",
      variant: "destructive",
    });
  };

    const handleTopUp = async () => {
    toast({ title: "إضافة الرصيد متوقفة مؤقتًا", description: "لا يمكن تسجيل حركة مالية بأمان قبل وجود سجل معاملات ذري يمنع التكرار ويوثق السبب والمنفذ.", variant: "destructive" });
    return;
    if (!topUpSelectedUser || !topUpAmount || Number(topUpAmount) <= 0) {
      toast({ title: "خطأ", description: "اختر مستخدم وأدخل مبلغ صحيح", variant: "destructive" });
      return;
    }

    setTopUpLoading(true);
    try {
      const amount = Number(topUpAmount);
      const { data: wallet } = await supabase.from("wallets").select("*").eq("bot_user_id", topUpSelectedUser.id).maybeSingle();

      if (wallet) {
        await supabase.from("wallets").update({
          balance: Number(wallet.balance) + amount,
          total_earned: Number(wallet.total_earned) + amount,
        }).eq("id", wallet.id);
      } else {
        await supabase.from("wallets").insert({
          bot_user_id: topUpSelectedUser.id,
          balance: amount,
          total_earned: amount,
        });
      }

      // Send Telegram notification
      if (topUpSelectedUser.telegram_id) {
        const reasonText = topUpReason ? `\n📝 السبب: ${topUpReason}` : "";
        await supabase.functions.invoke("telegram-bot", {
          body: {
            action: "notify",
            telegram_id: topUpSelectedUser.telegram_id,
            message: `🎁 <b>تم إضافة رصيد لمحفظتك!</b>\n\n💰 المبلغ: $${amount.toFixed(2)}${reasonText}\n\n✨ يمكنك استخدام رصيدك في الطلبات القادمة!`,
          },
        });
      }

      toast({ title: "تم بنجاح", description: `تم إضافة $${amount.toFixed(2)} لمحفظة ${topUpSelectedUser.first_name || topUpSelectedUser.username}` });
      setTopUpOpen(false);
      setTopUpAmount("");
      setTopUpReason("");
      setTopUpSelectedUser(null);
      setTopUpSearch("");
      fetchData();
    } catch (err) {
      toast({ title: "خطأ", description: "حدث خطأ أثناء إضافة الرصيد", variant: "destructive" });
    } finally {
      setTopUpLoading(false);
    }
  };

  const handleWithdrawal = async (requestId: string, newStatus: string) => {
    toast({ title: "معالجة السحب متوقفة مؤقتًا", description: "تغيير حالة السحب وتحديث المحفظة يجب أن يحدثا داخل معاملة قاعدة بيانات واحدة لمنع الخصم أو الإضافة المكررة.", variant: "destructive" });
    return;
    const request = withdrawals.find(w => w.id === requestId);
    if (!request) return;

    if (newStatus === "approved") {
      const { data: wallet } = await supabase.from("wallets").select("*").eq("bot_user_id", request.bot_user_id).maybeSingle();
      if (wallet) {
        await supabase.from("wallets").update({
          total_withdrawn: Number(wallet.total_withdrawn) + Number(request.amount),
          pending_withdrawal: Math.max(0, Number(wallet.pending_withdrawal) - Number(request.amount)),
          balance: Math.max(0, Number(wallet.balance)),
        }).eq("id", wallet.id);
      }
    } else if (newStatus === "rejected") {
      const { data: wallet } = await supabase.from("wallets").select("*").eq("bot_user_id", request.bot_user_id).maybeSingle();
      if (wallet) {
        await supabase.from("wallets").update({
          balance: Number(wallet.balance) + Number(request.amount),
          pending_withdrawal: Math.max(0, Number(wallet.pending_withdrawal) - Number(request.amount)),
        }).eq("id", wallet.id);
      }
    }

    await supabase.from("withdraw_requests").update({
      status: newStatus,
      admin_note: adminNote || null,
      processed_at: newStatus !== "pending" ? new Date().toISOString() : null,
    }).eq("id", requestId);

    if (request.bot_users?.telegram_id) {
      const statusLabel = statusConfig[newStatus]?.label || newStatus;
      await supabase.functions.invoke("telegram-bot", {
        body: {
          action: "notify",
          telegram_id: request.bot_users.telegram_id,
          message: `💰 تحديث طلب السحب:\nالمبلغ: $${request.amount}\nالحالة: ${statusLabel}${adminNote ? `\nملاحظة: ${adminNote}` : ""}`,
        },
      });
    }

    toast({ title: "تم التحديث", description: `تم تغيير حالة الطلب إلى: ${statusConfig[newStatus]?.label}` });
    setSelectedRequest(null);
    setAdminNote("");
    fetchData();
  };

  const totalBalance = wallets.reduce((s, w) => s + Number(w.balance || 0), 0);
  const totalEarned = wallets.reduce((s, w) => s + Number(w.total_earned || 0), 0);
  const totalWithdrawn = wallets.reduce((s, w) => s + Number(w.total_withdrawn || 0), 0);
  const pendingWithdrawals = withdrawals.filter(w => w.status === "pending");

  const userTypeLabels: Record<string, string> = {
    client: "عميل", booster: "معزز", seller: "بائع", marketer: "مسوّق", admin: "أدمن", employee: "موظف",
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="font-display text-3xl font-bold flex items-center gap-2">
              <Wallet className="h-8 w-8 text-primary" />
              إدارة المحفظة
            </h1>
            <p className="text-muted-foreground">أرصدة المستخدمين وطلبات السحب</p>
          </div>
          <div className="flex gap-2">
            <Button onClick={() => setTopUpOpen(true)} disabled className="gap-2 bg-gaming-green hover:bg-gaming-green/80 text-white">
              <Gift className="h-4 w-4" />
              إضافة رصيد
            </Button>
            <Button onClick={() => void fetchData()} variant="outline" className="gap-2" disabled={loading}>
              <RefreshCw className="h-4 w-4" />
              مزامنة
            </Button>
          </div>
        </div>

        <Alert variant="destructive">
          <ShieldAlert className="h-4 w-4" />
          <AlertTitle>وضع حماية العمليات المالية</AlertTitle>
          <AlertDescription>عرض الأرصدة وطلبات السحب متاح. الشحن اليدوي، مزامنة الأرصدة، واعتماد/رفض السحب متوقفة مؤقتًا لأن التنفيذ الحالي لا يستخدم سجل معاملات ذريًا ولا يحمي من التكرار. لن يتم تعديل أي رصيد من هذه الشاشة حتى تجهيز العمليات الآمنة.</AlertDescription>
        </Alert>
        {loadError && <Alert variant="destructive"><AlertTitle>خطأ في التحميل</AlertTitle><AlertDescription>{loadError} <Button size="sm" variant="outline" className="mt-2" onClick={() => void fetchData()}>إعادة المحاولة</Button></AlertDescription></Alert>}

        {/* Stats */}
        <div className="grid gap-4 md:grid-cols-4">
          <Card className="border-border/50 bg-card/80">
            <CardContent className="flex items-center gap-4 p-5">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/20 text-primary">
                <DollarSign className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">إجمالي الأرباح</p>
                <p className="font-display text-2xl font-bold">{format(totalEarned)}</p>
              </div>
            </CardContent>
          </Card>
          <Card className="border-border/50 bg-card/80">
            <CardContent className="flex items-center gap-4 p-5">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gaming-green/20 text-gaming-green">
                <Wallet className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">الرصيد المتاح</p>
                <p className="font-display text-2xl font-bold">{format(totalBalance)}</p>
              </div>
            </CardContent>
          </Card>
          <Card className="border-border/50 bg-card/80">
            <CardContent className="flex items-center gap-4 p-5">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gaming-orange/20 text-gaming-orange">
                <ArrowUpCircle className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">تم السحب</p>
                <p className="font-display text-2xl font-bold">{format(totalWithdrawn)}</p>
              </div>
            </CardContent>
          </Card>
          <Card className="border-border/50 bg-card/80">
            <CardContent className="flex items-center gap-4 p-5">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-destructive/20 text-destructive">
                <Clock className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">طلبات معلقة</p>
                <p className="font-display text-2xl font-bold">{pendingWithdrawals.length}</p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Wallets Table */}
        <Card className="border-border/50 bg-card/80">
          <CardHeader>
            <CardTitle className="font-display text-xl flex items-center gap-2">
              <Wallet className="h-5 w-5 text-primary" />
              محافظ المستخدمين
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>المستخدم</TableHead>
                  <TableHead>الرصيد</TableHead>
                  <TableHead>إجمالي الأرباح</TableHead>
                  <TableHead>تم السحب</TableHead>
                  <TableHead>معلق</TableHead>
                  <TableHead>إجراءات</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading && wallets.length === 0 ? (
                  <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">جارٍ تحميل المحافظ...</TableCell></TableRow>
                ) : wallets.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                      لا توجد محافظ - اضغط "مزامنة"
                    </TableCell>
                  </TableRow>
                ) : wallets.map((w) => (
                  <TableRow key={w.id}>
                    <TableCell className="font-medium">{w.bot_users?.first_name || w.bot_users?.username || "-"}</TableCell>
                    <TableCell className="font-bold text-gaming-green">{format(Number(w.balance))}</TableCell>
                    <TableCell>{format(Number(w.total_earned))}</TableCell>
                    <TableCell>{format(Number(w.total_withdrawn))}</TableCell>
                    <TableCell>{format(Number(w.pending_withdrawal))}</TableCell>
                    <TableCell>
                      <Button size="sm" variant="ghost" disabled title="الشحن متوقف مؤقتًا لحماية الأرصدة" className="text-gaming-green" onClick={() => {
                        setTopUpSelectedUser({ id: w.bot_user_id, telegram_id: w.bot_users?.telegram_id, first_name: w.bot_users?.first_name, username: w.bot_users?.username });
                        setTopUpOpen(true);
                      }}>
                        <Plus className="h-4 w-4 ml-1" />
                        شحن
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Withdrawal Requests */}
        <Card className="border-border/50 bg-card/80">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="font-display text-xl flex items-center gap-2">
              <ArrowDownCircle className="h-5 w-5 text-primary" />
              طلبات السحب
            </CardTitle>
            <Select value={filter} onValueChange={setFilter}>
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">الكل</SelectItem>
                <SelectItem value="pending">معلقة</SelectItem>
                <SelectItem value="approved">موافق عليها</SelectItem>
                <SelectItem value="rejected">مرفوضة</SelectItem>
                <SelectItem value="processing">جاري التحويل</SelectItem>
              </SelectContent>
            </Select>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>المعزز</TableHead>
                  <TableHead>المبلغ</TableHead>
                  <TableHead>طريقة الدفع</TableHead>
                  <TableHead>الحالة</TableHead>
                  <TableHead>التاريخ</TableHead>
                  <TableHead>إجراءات</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {withdrawals.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                      لا توجد طلبات سحب
                    </TableCell>
                  </TableRow>
                ) : withdrawals.map((wr) => {
                  const sc = statusConfig[wr.status] || statusConfig.pending;
                  return (
                    <TableRow key={wr.id}>
                      <TableCell className="font-medium">{wr.bot_users?.first_name || wr.bot_users?.username || "-"}</TableCell>
                      <TableCell className="font-bold">{format(Number(wr.amount))}</TableCell>
                      <TableCell>{wr.payment_method || "-"}</TableCell>
                      <TableCell>
                        <Badge className={`${sc.color}`} variant="secondary">{sc.label}</Badge>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {new Date(wr.created_at).toLocaleDateString("ar")}
                      </TableCell>
                      <TableCell>
                        {wr.status === "pending" && (
                          <Button size="sm" variant="outline" disabled title="متوقف لحين تجهيز المعالجة المالية الآمنة" onClick={() => { setSelectedRequest(wr); setAdminNote(""); }}>
                            مراجعة
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Review Dialog */}
        <Dialog open={!!selectedRequest} onOpenChange={(o) => { if (!o) setSelectedRequest(null); }}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="font-display">مراجعة طلب السحب</DialogTitle>
            </DialogHeader>
            {selectedRequest && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-lg bg-secondary/50 p-3">
                    <p className="text-xs text-muted-foreground">المعزز</p>
                    <p className="font-bold">{selectedRequest.bot_users?.first_name || selectedRequest.bot_users?.username}</p>
                  </div>
                  <div className="rounded-lg bg-secondary/50 p-3">
                    <p className="text-xs text-muted-foreground">المبلغ</p>
                    <p className="font-bold text-primary">{format(Number(selectedRequest.amount))}</p>
                  </div>
                  <div className="rounded-lg bg-secondary/50 p-3">
                    <p className="text-xs text-muted-foreground">طريقة الدفع</p>
                    <p className="font-bold">{selectedRequest.payment_method || "غير محدد"}</p>
                  </div>
                  <div className="rounded-lg bg-secondary/50 p-3">
                    <p className="text-xs text-muted-foreground">الرصيد الحالي</p>
                    <p className="font-bold">{format(Number(selectedRequest.wallets?.balance || 0))}</p>
                  </div>
                </div>
                {selectedRequest.payment_details && (
                  <div className="rounded-lg bg-secondary/50 p-3">
                    <p className="text-xs text-muted-foreground">تفاصيل الدفع</p>
                    <p className="text-sm">{selectedRequest.payment_details}</p>
                  </div>
                )}
                <div>
                  <label className="text-sm text-muted-foreground">ملاحظة الأدمن (اختياري)</label>
                  <Textarea value={adminNote} onChange={(e) => setAdminNote(e.target.value)} placeholder="أضف ملاحظة..." />
                </div>
                <div className="flex gap-2">
                  <Button className="flex-1 bg-gaming-green hover:bg-gaming-green/80 text-white" onClick={() => handleWithdrawal(selectedRequest.id, "approved")}>
                    <CheckCircle className="h-4 w-4 ml-2" />
                    موافقة
                  </Button>
                  <Button className="flex-1" variant="destructive" onClick={() => handleWithdrawal(selectedRequest.id, "rejected")}>
                    <XCircle className="h-4 w-4 ml-2" />
                    رفض
                  </Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Top-Up Dialog */}
        <Dialog open={topUpOpen} onOpenChange={(o) => { if (!o) { setTopUpOpen(false); setTopUpSelectedUser(null); setTopUpAmount(""); setTopUpReason(""); setTopUpSearch(""); } }}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="font-display flex items-center gap-2">
                <Gift className="h-5 w-5 text-gaming-green" />
                إضافة رصيد للمحفظة
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              {/* User Selection */}
              {topUpSelectedUser ? (
                <div className="flex items-center justify-between rounded-lg bg-gaming-green/10 border border-gaming-green/30 p-3">
                  <div>
                    <p className="text-xs text-muted-foreground">المستخدم المحدد</p>
                    <p className="font-bold">{topUpSelectedUser.first_name || topUpSelectedUser.username || "مستخدم"}</p>
                  </div>
                  <Button size="sm" variant="ghost" onClick={() => setTopUpSelectedUser(null)}>تغيير</Button>
                </div>
              ) : (
                <div className="space-y-2">
                  <label className="text-sm font-medium">اختر المستخدم</label>
                  <div className="relative">
                    <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      value={topUpSearch}
                      onChange={(e) => setTopUpSearch(e.target.value)}
                      placeholder="ابحث بالاسم أو اليوزر..."
                      className="pr-9"
                    />
                  </div>
                  <div className="max-h-40 overflow-y-auto rounded-lg border border-border/50 divide-y divide-border/30">
                    {topUpUsers.length === 0 ? (
                      <p className="text-center text-sm text-muted-foreground py-4">لا توجد نتائج</p>
                    ) : topUpUsers.map((u) => (
                      <button
                        key={u.id}
                        className="w-full flex items-center justify-between p-2.5 hover:bg-secondary/50 transition-colors text-right"
                        onClick={() => setTopUpSelectedUser(u)}
                      >
                        <span className="font-medium text-sm">{u.first_name || u.username || "—"}</span>
                        <Badge variant="outline" className="text-xs">{userTypeLabels[u.user_type] || u.user_type}</Badge>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Amount */}
              <div>
                <label className="text-sm font-medium">المبلغ ($)</label>
                <Input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={topUpAmount}
                  onChange={(e) => setTopUpAmount(e.target.value)}
                  placeholder="0.00"
                  className="text-lg font-bold"
                />
              </div>

              {/* Quick amounts */}
              <div className="flex gap-2 flex-wrap">
                {[1, 5, 10, 25, 50, 100].map((amt) => (
                  <Button key={amt} size="sm" variant="outline" className="text-xs" onClick={() => setTopUpAmount(String(amt))}>
                    ${amt}
                  </Button>
                ))}
              </div>

              {/* Reason */}
              <div>
                <label className="text-sm font-medium">السبب (اختياري)</label>
                <Textarea
                  value={topUpReason}
                  onChange={(e) => setTopUpReason(e.target.value)}
                  placeholder="مثال: هدية ترويجية، تعويض، مكافأة..."
                  rows={2}
                />
              </div>

              <Button
                className="w-full gap-2 bg-gaming-green hover:bg-gaming-green/80 text-white"
                onClick={handleTopUp}
                disabled={topUpLoading || !topUpSelectedUser || !topUpAmount || Number(topUpAmount) <= 0}
              >
                {topUpLoading ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Gift className="h-4 w-4" />}
                إضافة {topUpAmount ? `$${Number(topUpAmount).toFixed(2)}` : "رصيد"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
};

export default WalletPage;
