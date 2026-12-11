import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import { CreditCard, Plus, Pencil, Loader2, Trash2, RefreshCw } from "lucide-react";

interface PaymentMethod {
  id: string;
  name: string;
  name_ar: string;
  type: string;
  icon: string;
  details: Record<string, string>;
  instructions_ar: string | null;
  is_active: boolean;
  sort_order: number;
}

const emptyForm = {
  name: "", name_ar: "", type: "manual", icon: "💳",
  details_text: "", instructions_ar: "", is_active: true, sort_order: 0,
};

const PaymentMethods = () => {
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<PaymentMethod | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const fetch_ = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    const { data, error } = await supabase.from("payment_methods").select("*").order("sort_order");
    if (error) {
      setLoadError(error.message);
      toast({ title: "تعذر تحميل طرق الدفع", description: error.message, variant: "destructive" });
    } else {
      setMethods((data as PaymentMethod[]) || []);
    }
    setLoading(false);
  }, []);

  useEffect(() => { void fetch_(); }, [fetch_]);

  const openNew = () => { setEditing(null); setForm(emptyForm); setOpen(true); };
  const openEdit = (m: PaymentMethod) => {
    setEditing(m);
    setForm({
      name: m.name, name_ar: m.name_ar, type: m.type, icon: m.icon,
      details_text: Object.entries(m.details || {}).map(([k, v]) => `${k}: ${v}`).join("\n"),
      instructions_ar: m.instructions_ar || "", is_active: m.is_active, sort_order: m.sort_order,
    });
    setOpen(true);
  };

  const publicDetailKeys = new Set([
    "account_number", "account_name", "bank_name", "wallet_number", "phone_number",
    "wallet_provider", "iban", "swift", "branch", "address", "merchant_id",
    "merchant_reference", "reference", "payment_link", "qr_code_url", "receiver_name",
    "receiver_phone", "cash_code", "cash_agent", "service_name",
  ]);

  const parseDetails = (text: string): Record<string, string> => {
    const obj: Record<string, string> = {};
    text.split("\n").filter(Boolean).forEach(line => {
      const idx = line.indexOf(":");
      if (idx > 0) {
        const key = line.slice(0, idx).trim().toLowerCase();
        const value = line.slice(idx + 1).trim();
        if (!publicDetailKeys.has(key)) {
          throw new Error(`حقل غير مسموح: ${key}. استخدم حقول الدفع العامة المعتمدة فقط.`);
        }
        if (value) obj[key] = value;
      }
    });
    return obj;
  };

  const handleSave = async () => {
    if (!form.name || !form.name_ar) {
      toast({ title: "خطأ", description: "الاسم مطلوب", variant: "destructive" });
      return;
    }
    let publicDetails: Record<string, string>;
    try {
      publicDetails = parseDetails(form.details_text);
    } catch (error) {
      toast({ title: "تفاصيل دفع غير صالحة", description: error instanceof Error ? error.message : "راجع الحقول المدخلة.", variant: "destructive" });
      return;
    }
    setSaving(true);
    const payload = {
      name: form.name, name_ar: form.name_ar, type: form.type, icon: form.icon,
      details: publicDetails,
      instructions_ar: form.instructions_ar || null,
      is_active: form.is_active, sort_order: form.sort_order,
    };

    const { error } = editing
      ? await supabase.from("payment_methods").update(payload).eq("id", editing.id)
      : await supabase.from("payment_methods").insert(payload);

    if (error) toast({ title: "خطأ", description: error.message, variant: "destructive" });
    else { toast({ title: "تم الحفظ" }); setOpen(false); await fetch_(); }
    setSaving(false);
  };

  const toggleActive = async (m: PaymentMethod) => {
    setUpdatingId(m.id);
    const { error } = await supabase.from("payment_methods").update({ is_active: !m.is_active }).eq("id", m.id);
    setUpdatingId(null);
    if (error) {
      toast({ title: "تعذر تغيير حالة طريقة الدفع", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: m.is_active ? "تم إيقاف طريقة الدفع" : "تم تفعيل طريقة الدفع" });
    await fetch_();
  };

  const deleteMethod = async (id: string) => {
    if (!confirm("تأكيد حذف طريقة الدفع؟")) return;
    const { error } = await supabase.from("payment_methods").delete().eq("id", id);
    if (error) {
      toast({ title: "تعذر حذف طريقة الدفع", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "تم حذف طريقة الدفع" });
    await fetch_();
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-3xl font-bold flex items-center gap-2">
              <CreditCard className="h-7 w-7 text-primary" />
              طرق الدفع
            </h1>
            <p className="text-muted-foreground">إدارة طرق الدفع المتاحة للعملاء</p>
          </div>
          <Button variant="outline" onClick={() => void fetch_()} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ml-2 ${loading ? "animate-spin" : ""}`} /> تحديث
          </Button>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button onClick={openNew}><Plus className="h-4 w-4 ml-2" /> إضافة طريقة</Button>
            </DialogTrigger>
            <DialogContent dir="rtl" className="max-w-lg">
              <DialogHeader>
                <DialogTitle>{editing ? "تعديل" : "إضافة"} طريقة دفع</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>الاسم (EN)</Label>
                    <Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Vodafone Cash" />
                  </div>
                  <div>
                    <Label>الاسم (AR)</Label>
                    <Input value={form.name_ar} onChange={e => setForm({ ...form, name_ar: e.target.value })} placeholder="فودافون كاش" />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <Label>النوع</Label>
                    <Select value={form.type} onValueChange={v => setForm({ ...form, type: v })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="manual">يدوي (تحويل)</SelectItem>
                        <SelectItem value="online">أونلاين</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>الأيقونة</Label>
                    <Input value={form.icon} onChange={e => setForm({ ...form, icon: e.target.value })} placeholder="💳" />
                  </div>
                  <div>
                    <Label>الترتيب</Label>
                    <Input type="number" value={form.sort_order} onChange={e => setForm({ ...form, sort_order: +e.target.value })} />
                  </div>
                </div>
                <div>
                  <Label>تفاصيل الدفع (سطر لكل حقل: المفتاح: القيمة)</Label>
                  <Textarea value={form.details_text} onChange={e => setForm({ ...form, details_text: e.target.value })}
                    placeholder={"account_number: 123456789\naccount_name: Xpro BOOST\nbank_name: اسم البنك"} rows={3} />
                  <p className="mt-1 text-xs text-muted-foreground">
                    هذه البيانات تظهر للعملاء. استخدم بيانات التحويل العامة فقط؛ لا تضع كلمات مرور أو مفاتيح API أو Tokens هنا.
                    الحقول المسموحة: account_number, account_name, bank_name, wallet_number, phone_number, wallet_provider, IBAN, SWIFT, branch, address, merchant_id, merchant_reference, reference, payment_link, qr_code_url, receiver_name, receiver_phone, cash_code, cash_agent, service_name.
                  </p>
                </div>
                <div>
                  <Label>تعليمات للعميل (عربي)</Label>
                  <Textarea value={form.instructions_ar} onChange={e => setForm({ ...form, instructions_ar: e.target.value })}
                    placeholder="حوّل المبلغ على الرقم أعلاه ثم أرسل إثبات" rows={2} />
                </div>
                <div className="flex items-center gap-2">
                  <Switch checked={form.is_active} onCheckedChange={v => setForm({ ...form, is_active: v })} />
                  <Label>مفعّلة</Label>
                </div>
              </div>
              <DialogFooter>
                <Button onClick={handleSave} disabled={saving}>
                  {saving && <Loader2 className="h-4 w-4 animate-spin ml-2" />}
                  حفظ
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

        <Card className="border-border/50 bg-card/80">
          <CardContent className="p-0">
            {loading && methods.length === 0 ? (
              <div className="flex justify-center py-16"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
            ) : loadError && methods.length === 0 ? (
              <div className="py-10 text-center space-y-3">
                <p className="text-sm text-destructive">تعذر تحميل طرق الدفع: {loadError}</p>
                <Button variant="outline" onClick={() => void fetch_()}>إعادة المحاولة</Button>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>الأيقونة</TableHead>
                    <TableHead>الاسم</TableHead>
                    <TableHead>النوع</TableHead>
                    <TableHead>التفاصيل</TableHead>
                    <TableHead>الحالة</TableHead>
                    <TableHead>إجراءات</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {methods.length === 0 ? (
                    <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">لا توجد طرق دفع</TableCell></TableRow>
                  ) : methods.map(m => (
                    <TableRow key={m.id}>
                      <TableCell className="text-2xl">{m.icon}</TableCell>
                      <TableCell>
                        <div className="font-medium">{m.name_ar}</div>
                        <div className="text-xs text-muted-foreground">{m.name}</div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={m.type === "online" ? "bg-primary/10 text-primary" : "bg-yellow-500/10 text-yellow-400"}>
                          {m.type === "online" ? "أونلاين" : "يدوي"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground max-w-48 truncate">
                        {Object.entries(m.details || {}).map(([k, v]) => `${k}: ${v}`).join(" | ")}
                      </TableCell>
                      <TableCell>
                        <Switch checked={m.is_active} disabled={updatingId === m.id} onCheckedChange={() => toggleActive(m)} />
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button size="sm" variant="ghost" onClick={() => openEdit(m)}><Pencil className="h-3.5 w-3.5" /></Button>
                          <Button size="sm" variant="ghost" className="text-destructive" onClick={() => deleteMethod(m.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default PaymentMethods;
