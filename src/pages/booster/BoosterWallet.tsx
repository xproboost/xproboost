import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import BoosterLayout from "@/components/BoosterLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { motion } from "framer-motion";
import { Wallet, ArrowDownToLine, DollarSign, Clock, CheckCircle, XCircle, Loader2, TrendingUp, ShieldAlert, RefreshCw } from "lucide-react";

const statusConfig: Record<string, { label: string; color: string; icon: any }> = {
  pending: { label: "قيد المراجعة", color: "bg-yellow-500/20 text-yellow-400", icon: Clock },
  approved: { label: "تم التحويل", color: "bg-gaming-green/20 text-gaming-green", icon: CheckCircle },
  rejected: { label: "مرفوض", color: "bg-destructive/20 text-destructive", icon: XCircle },
};

const BoosterWallet = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [wallet, setWallet] = useState<any>(null);
  const [withdrawals, setWithdrawals] = useState<any[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({ amount: "", method: "usdt", details: "" });
  const [loadError, setLoadError] = useState<string | null>(null);
  const requestIdRef = useRef<string | null>(null);

  const fetchData = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(null);
    try {
      const { data: walletData, error: walletError } = await supabase
        .from("wallets")
        .select("*")
        .maybeSingle();
      if (walletError) throw walletError;
      setWallet(walletData);

      if (walletData) {
        const { data: withdrawalData, error: withdrawalError } = await supabase
          .from("withdraw_requests")
          .select("*")
          .eq("wallet_id", walletData.id)
          .order("created_at", { ascending: false });
        if (withdrawalError) throw withdrawalError;
        setWithdrawals(withdrawalData || []);
      } else {
        setWithdrawals([]);
      }
    } catch (error: any) {
      setLoadError(error?.message || "تعذر تحميل بيانات المحفظة");
      toast({ title: "تعذر تحميل المحفظة", description: error?.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const handleWithdraw = async () => {
    const amount = Number(form.amount);
    if (!/^\d+(\.\d{1,2})?$/.test(form.amount.trim()) || !Number.isFinite(amount) || amount <= 0 || amount >= 1000000000) {
      toast({ title: "مبلغ غير صالح", description: "أدخل مبلغًا موجبًا بحد أقصى منزلتين عشريتين.", variant: "destructive" });
      return;
    }
    if (form.details.trim().length < 3 || form.details.trim().length > 500) {
      toast({ title: "تفاصيل الدفع غير مكتملة", description: "أدخل بيانات دفع صحيحة بين 3 و500 حرف.", variant: "destructive" });
      return;
    }
    setSubmitting(true);
    try {
      const { data, error } = await supabase.rpc("request_withdrawal", {
        _request_id: requestIdRef.current ?? (requestIdRef.current = crypto.randomUUID()),
        _amount: amount,
        _payment_method: form.method,
        _payment_details: form.details.trim(),
      });
      if (error) throw error;
      toast({
        title: "تم إرسال طلب السحب",
        description: data?.already_processed ? "تم العثور على الطلب السابق دون إنشاء طلب مكرر." : "تم حجز المبلغ بأمان وإرسال الطلب للمراجعة.",
      });
      requestIdRef.current = null;
      setDialogOpen(false);
      setForm({ amount: "", method: "usdt", details: "" });
      await fetchData();
    } catch (error: any) {
      toast({ title: "تعذر تقديم طلب السحب", description: error?.message || "حدث خطأ غير متوقع.", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <BoosterLayout>
        <div className="flex items-center justify-center min-h-[60vh]">
          <Loader2 className="h-10 w-10 animate-spin text-primary" />
        </div>
      </BoosterLayout>
    );
  }

  return (
    <BoosterLayout>
      <div className="space-y-6">
        <Alert>
          <ShieldAlert className="h-4 w-4" />
          <AlertTitle>حماية رصيد المعزز</AlertTitle>
          <AlertDescription>طلبات السحب تُسجّل الآن عبر معاملة ذرية تحجز المبلغ وتمنع تجاوز الرصيد والطلبات المكررة. يظل الدفع الفعلي خاضعًا لمراجعة الإدارة.</AlertDescription>
        </Alert>
        {loadError && <Alert variant="destructive"><AlertTitle>خطأ في التحميل</AlertTitle><AlertDescription>{loadError} <Button size="sm" variant="outline" className="mt-2" onClick={() => void fetchData()}>إعادة المحاولة</Button></AlertDescription></Alert>}
        <div className="flex justify-end"><Button variant="outline" onClick={() => void fetchData()} disabled={loading}><RefreshCw className="h-4 w-4 ml-2" /> تحديث البيانات</Button></div>
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="font-display text-3xl font-bold flex items-center gap-2">
              <Wallet className="h-7 w-7 text-primary" />
              محفظتي
            </h1>
            <p className="text-muted-foreground">إدارة أرباحك وطلبات السحب</p>
          </div>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button className="glow-primary font-display" disabled={submitting || !wallet}>
                <ArrowDownToLine className="h-4 w-4 ml-2" />
                طلب سحب
              </Button>
            </DialogTrigger>
            <DialogContent dir="rtl">
              <DialogHeader>
                <DialogTitle className="font-display">طلب سحب جديد</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>المبلغ ($)</Label>
                  <Input
                    type="number"
                    value={form.amount}
                    onChange={e => { requestIdRef.current = null; setForm(f => ({ ...f, amount: e.target.value })); }}
                    placeholder="0.00"
                    dir="ltr"
                    className="bg-secondary/50 border-border/50"
                  />
                  <p className="text-xs text-muted-foreground">المتاح: ${Math.max(0, Number(wallet?.balance || 0) - Number(wallet?.pending_withdrawal || 0))}</p>
                </div>
                <div className="space-y-2">
                  <Label>طريقة الدفع</Label>
                  <Select value={form.method} onValueChange={v => { requestIdRef.current = null; setForm(f => ({ ...f, method: v })); }}>
                    <SelectTrigger className="bg-secondary/50 border-border/50">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="usdt">USDT (TRC20)</SelectItem>
                      <SelectItem value="paypal">PayPal</SelectItem>
                      <SelectItem value="bank">تحويل بنكي</SelectItem>
                      <SelectItem value="vodafone_cash">فودافون كاش</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>تفاصيل الدفع</Label>
                  <Textarea
                    value={form.details}
                    onChange={e => { requestIdRef.current = null; setForm(f => ({ ...f, details: e.target.value })); }}
                    placeholder="عنوان المحفظة أو رقم الحساب..."
                    className="bg-secondary/50 border-border/50"
                  />
                </div>
                <Button onClick={handleWithdraw} disabled={submitting} className="w-full glow-primary font-display">
                  {submitting && <Loader2 className="h-4 w-4 animate-spin ml-2" />}
                  تقديم طلب السحب
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {/* Balance Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: "الرصيد الحالي", value: `$${wallet?.balance || 0}`, icon: DollarSign, color: "text-primary" },
            { label: "إجمالي الأرباح", value: `$${wallet?.total_earned || 0}`, icon: TrendingUp, color: "text-gaming-green" },
            { label: "تم سحبها", value: `$${wallet?.total_withdrawn || 0}`, icon: ArrowDownToLine, color: "text-blue-400" },
            { label: "معلق", value: `$${wallet?.pending_withdrawal || 0}`, icon: Clock, color: "text-yellow-400" },
          ].map((s, i) => (
            <motion.div key={s.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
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

        {/* Withdrawal History */}
        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="font-display text-xl flex items-center gap-2">
              <ArrowDownToLine className="h-5 w-5 text-primary" />
              سجل طلبات السحب
            </CardTitle>
          </CardHeader>
          <CardContent>
            {withdrawals.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Wallet className="h-10 w-10 mx-auto mb-2 opacity-30" />
                <p>لا توجد طلبات سحب بعد</p>
              </div>
            ) : (
              <div className="space-y-3">
                {withdrawals.map((wr, i) => {
                  const s = statusConfig[wr.status] || statusConfig.pending;
                  return (
                    <motion.div
                      key={wr.id}
                      initial={{ opacity: 0, x: 10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.03 }}
                      className="flex items-center justify-between rounded-lg border border-border/30 bg-secondary/30 p-4"
                    >
                      <div className="flex items-center gap-3">
                        <s.icon className="h-5 w-5 text-muted-foreground" />
                        <div>
                          <p className="font-medium">${wr.amount}</p>
                          <p className="text-xs text-muted-foreground">
                            {wr.payment_method} • {new Date(wr.created_at).toLocaleDateString("ar")}
                          </p>
                        </div>
                      </div>
                      <Badge variant="outline" className={s.color}>{s.label}</Badge>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </BoosterLayout>
  );
};

export default BoosterWallet;
