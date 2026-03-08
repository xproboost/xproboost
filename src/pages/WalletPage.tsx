import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import { Wallet, ArrowDownCircle, ArrowUpCircle, DollarSign, Clock, CheckCircle, XCircle, RefreshCw } from "lucide-react";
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

  const fetchData = async () => {
    setLoading(true);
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
    setWallets(walletsRes.data || []);
    setWithdrawals(withdrawalsRes.data || []);
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, [filter]);

  useEffect(() => {
    const ch = supabase
      .channel("wallet-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "wallets" }, () => fetchData())
      .on("postgres_changes", { event: "*", schema: "public", table: "withdraw_requests" }, () => fetchData())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, []);

  const syncWallets = async () => {
    const { data: users } = await supabase.from("bot_users").select("id");
    if (!users) return;

    for (const user of users) {
      const { data: orders } = await supabase
        .from("orders")
        .select("booster_profit, status")
        .eq("bot_user_id", user.id)
        .eq("status", "completed");

      const totalEarned = (orders || []).reduce((s, o) => s + Number(o.booster_profit || 0), 0);

      const { data: existing } = await supabase.from("wallets").select("id, total_withdrawn, pending_withdrawal").eq("bot_user_id", user.id).maybeSingle();

      const totalWithdrawn = existing?.total_withdrawn || 0;
      const pending = existing?.pending_withdrawal || 0;
      const balance = totalEarned - totalWithdrawn - pending;

      await supabase.from("wallets").upsert({
        bot_user_id: user.id,
        balance: Math.max(0, balance),
        total_earned: totalEarned,
        total_withdrawn: totalWithdrawn,
        pending_withdrawal: pending,
      }, { onConflict: "bot_user_id" });
    }

    toast({ title: "تم المزامنة", description: "تم تحديث أرصدة جميع المحافظ" });
    fetchData();
  };

  const handleWithdrawal = async (requestId: string, newStatus: string) => {
    const request = withdrawals.find(w => w.id === requestId);
    if (!request) return;

    if (newStatus === "approved") {
      // Update wallet: move from pending to withdrawn
      const { data: wallet } = await supabase.from("wallets").select("*").eq("bot_user_id", request.bot_user_id).maybeSingle();
      if (wallet) {
        await supabase.from("wallets").update({
          total_withdrawn: Number(wallet.total_withdrawn) + Number(request.amount),
          pending_withdrawal: Math.max(0, Number(wallet.pending_withdrawal) - Number(request.amount)),
          balance: Math.max(0, Number(wallet.balance)),
        }).eq("id", wallet.id);
      }
    } else if (newStatus === "rejected") {
      // Return pending amount to balance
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

    // Notify via Telegram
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

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-3xl font-bold flex items-center gap-2">
              <Wallet className="h-8 w-8 text-primary" />
              إدارة المحفظة
            </h1>
            <p className="text-muted-foreground">أرصدة المعززين وطلبات السحب</p>
          </div>
          <Button onClick={syncWallets} className="gap-2">
            <RefreshCw className="h-4 w-4" />
            مزامنة الأرصدة
          </Button>
        </div>

        {/* Stats */}
        <div className="grid gap-4 md:grid-cols-4">
          <Card className="border-border/50 bg-card/80">
            <CardContent className="flex items-center gap-4 p-5">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/20 text-primary">
                <DollarSign className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">إجمالي الأرباح</p>
                <p className="font-display text-2xl font-bold">${totalEarned.toFixed(2)}</p>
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
                <p className="font-display text-2xl font-bold">${totalBalance.toFixed(2)}</p>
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
                <p className="font-display text-2xl font-bold">${totalWithdrawn.toFixed(2)}</p>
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
              محافظ المعززين
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>المعزز</TableHead>
                  <TableHead>الرصيد</TableHead>
                  <TableHead>إجمالي الأرباح</TableHead>
                  <TableHead>تم السحب</TableHead>
                  <TableHead>معلق</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {wallets.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                      لا توجد محافظ - اضغط "مزامنة الأرصدة"
                    </TableCell>
                  </TableRow>
                ) : wallets.map((w) => (
                  <TableRow key={w.id}>
                    <TableCell className="font-medium">{w.bot_users?.first_name || w.bot_users?.username || "-"}</TableCell>
                    <TableCell className="font-bold text-gaming-green">${Number(w.balance).toFixed(2)}</TableCell>
                    <TableCell>${Number(w.total_earned).toFixed(2)}</TableCell>
                    <TableCell>${Number(w.total_withdrawn).toFixed(2)}</TableCell>
                    <TableCell>${Number(w.pending_withdrawal).toFixed(2)}</TableCell>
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
                      <TableCell className="font-bold">${Number(wr.amount).toFixed(2)}</TableCell>
                      <TableCell>{wr.payment_method || "-"}</TableCell>
                      <TableCell>
                        <Badge className={`${sc.color}`} variant="secondary">{sc.label}</Badge>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {new Date(wr.created_at).toLocaleDateString("ar")}
                      </TableCell>
                      <TableCell>
                        {wr.status === "pending" && (
                          <Button size="sm" variant="outline" onClick={() => { setSelectedRequest(wr); setAdminNote(""); }}>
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
                    <p className="font-bold text-primary">${Number(selectedRequest.amount).toFixed(2)}</p>
                  </div>
                  <div className="rounded-lg bg-secondary/50 p-3">
                    <p className="text-xs text-muted-foreground">طريقة الدفع</p>
                    <p className="font-bold">{selectedRequest.payment_method || "غير محدد"}</p>
                  </div>
                  <div className="rounded-lg bg-secondary/50 p-3">
                    <p className="text-xs text-muted-foreground">الرصيد الحالي</p>
                    <p className="font-bold">${Number(selectedRequest.wallets?.balance || 0).toFixed(2)}</p>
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
      </div>
    </DashboardLayout>
  );
};

export default WalletPage;
