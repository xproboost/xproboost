import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import { Pencil, Plus, Trash2, Ticket, Copy, Percent, DollarSign } from "lucide-react";

interface CouponForm {
  code: string;
  discount_type: "percentage" | "fixed";
  discount_value: number;
  max_uses: string | number;
  min_order_amount: number;
  max_discount_amount: string | number;
  is_active: boolean;
  expires_at: string;
}

const emptyForm: CouponForm = {
  code: "",
  discount_type: "percentage",
  discount_value: 0,
  max_uses: "",
  min_order_amount: 0,
  max_discount_amount: "",
  is_active: true,
  expires_at: "",
};

const CouponManagement = () => {
  const [coupons, setCoupons] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState<CouponForm>({ ...emptyForm });

  const fetchData = async () => {
    const { data } = await supabase.from("discount_coupons").select("*").order("created_at", { ascending: false });
    setCoupons(data || []);
  };

  useEffect(() => { fetchData(); }, []);

  const generateCode = () => {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    let code = "XP";
    for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
    setForm({ ...form, code });
  };

  const openAdd = () => {
    setEditing(null);
    setForm({ ...emptyForm });
    setOpen(true);
  };

  const openEdit = (c: any) => {
    setEditing(c);
    setForm({
      code: c.code,
      discount_type: c.discount_type,
      discount_value: c.discount_value,
      max_uses: c.max_uses ?? "",
      min_order_amount: c.min_order_amount,
      max_discount_amount: c.max_discount_amount ?? "",
      is_active: c.is_active,
      expires_at: c.expires_at ? new Date(c.expires_at).toISOString().slice(0, 16) : "",
    });
    setOpen(true);
  };

  const save = async () => {
    if (!form.code) {
      toast({ title: "خطأ", description: "يرجى إدخال كود الكوبون", variant: "destructive" });
      return;
    }
    if (form.discount_value <= 0) {
      toast({ title: "خطأ", description: "يرجى إدخال قيمة خصم صحيحة", variant: "destructive" });
      return;
    }

    const payload: any = {
      code: form.code.toUpperCase().trim(),
      discount_type: form.discount_type,
      discount_value: +form.discount_value,
      max_uses: form.max_uses === "" || form.max_uses === null ? null : +form.max_uses,
      min_order_amount: +form.min_order_amount,
      max_discount_amount: form.max_discount_amount === "" || form.max_discount_amount === null ? null : +form.max_discount_amount,
      is_active: form.is_active,
      expires_at: form.expires_at ? new Date(form.expires_at).toISOString() : null,
    };

    const { error } = editing
      ? await supabase.from("discount_coupons").update(payload).eq("id", editing.id)
      : await supabase.from("discount_coupons").insert(payload);

    if (error) {
      toast({ title: "خطأ", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "تم الحفظ" });
    setOpen(false);
    fetchData();
  };

  const toggle = async (id: string, active: boolean) => {
    await supabase.from("discount_coupons").update({ is_active: active }).eq("id", id);
    fetchData();
  };

  const remove = async (id: string) => {
    if (!confirm("حذف هذا الكوبون؟")) return;
    await supabase.from("discount_coupons").delete().eq("id", id);
    fetchData();
  };

  const copyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    toast({ title: "تم النسخ", description: code });
  };

  const isExpired = (c: any) => c.expires_at && new Date(c.expires_at) < new Date();
  const isMaxedOut = (c: any) => c.max_uses !== null && c.used_count >= c.max_uses;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center">
              <Ticket className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h1 className="text-2xl font-bold">كوبونات الخصم</h1>
              <p className="text-muted-foreground text-sm">إدارة أكواد الخصم للعملاء</p>
            </div>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button onClick={openAdd}><Plus className="h-4 w-4 ml-2" /> إضافة كوبون</Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader><DialogTitle>{editing ? "تعديل كوبون" : "إضافة كوبون خصم"}</DialogTitle></DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label>كود الكوبون</Label>
                  <div className="flex gap-2">
                    <Input
                      value={form.code}
                      onChange={e => setForm({ ...form, code: e.target.value.toUpperCase() })}
                      placeholder="مثال: XPSUMMER20"
                      className="font-mono"
                    />
                    <Button type="button" variant="outline" size="icon" onClick={generateCode} title="توليد تلقائي">
                      🎲
                    </Button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>نوع الخصم</Label>
                    <Select value={form.discount_type} onValueChange={(v: "percentage" | "fixed") => setForm({ ...form, discount_type: v })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="percentage">نسبة مئوية %</SelectItem>
                        <SelectItem value="fixed">مبلغ ثابت $</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>قيمة الخصم</Label>
                    <Input
                      type="number"
                      value={form.discount_value}
                      onChange={e => setForm({ ...form, discount_value: +e.target.value })}
                      placeholder={form.discount_type === "percentage" ? "10" : "5.00"}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>الحد الأقصى للاستخدام (فارغ = بلا حد)</Label>
                    <Input
                      type="number"
                      value={form.max_uses}
                      onChange={e => setForm({ ...form, max_uses: e.target.value === "" ? "" : +e.target.value })}
                      placeholder="بلا حد"
                    />
                  </div>
                  <div>
                    <Label>الحد الأدنى للطلب $</Label>
                    <Input
                      type="number"
                      value={form.min_order_amount}
                      onChange={e => setForm({ ...form, min_order_amount: +e.target.value })}
                    />
                  </div>
                </div>
                {form.discount_type === "percentage" && (
                  <div>
                    <Label>أقصى مبلغ خصم $ (فارغ = بلا حد)</Label>
                    <Input
                      type="number"
                      value={form.max_discount_amount}
                      onChange={e => setForm({ ...form, max_discount_amount: e.target.value === "" ? "" : +e.target.value })}
                      placeholder="بلا حد"
                    />
                  </div>
                )}
                <div>
                  <Label>تاريخ الانتهاء (اختياري)</Label>
                  <Input
                    type="datetime-local"
                    value={form.expires_at}
                    onChange={e => setForm({ ...form, expires_at: e.target.value })}
                  />
                </div>
                <div className="flex items-center gap-2">
                  <Switch checked={form.is_active} onCheckedChange={v => setForm({ ...form, is_active: v })} />
                  <Label>مفعّل</Label>
                </div>
                <Button className="w-full" onClick={save}>{editing ? "حفظ التعديلات" : "إضافة"}</Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        <div className="grid gap-3">
          {coupons.map(c => {
            const expired = isExpired(c);
            const maxed = isMaxedOut(c);
            return (
              <Card key={c.id} className={`border-border/50 ${(!c.is_active || expired || maxed) ? "opacity-50" : ""}`}>
                <CardContent className="flex items-center justify-between p-4">
                  <div className="flex items-center gap-4">
                    <div className={`h-12 w-12 rounded-xl flex items-center justify-center ${c.discount_type === "percentage" ? "bg-primary/10" : "bg-green-500/10"}`}>
                      {c.discount_type === "percentage"
                        ? <Percent className="h-5 w-5 text-primary" />
                        : <DollarSign className="h-5 w-5 text-green-500" />
                      }
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <button onClick={() => copyCode(c.code)} className="font-mono font-bold text-lg hover:text-primary transition-colors flex items-center gap-1">
                          {c.code}
                          <Copy className="h-3.5 w-3.5 text-muted-foreground" />
                        </button>
                        <Badge variant={c.is_active && !expired && !maxed ? "default" : "secondary"}>
                          {expired ? "منتهي" : maxed ? "مستنفذ" : c.is_active ? "مفعّل" : "معطّل"}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-3 text-sm text-muted-foreground mt-1">
                        <span>
                          {c.discount_type === "percentage" ? `${c.discount_value}%` : `$${c.discount_value}`} خصم
                        </span>
                        <span>•</span>
                        <span>استُخدم {c.used_count}{c.max_uses ? `/${c.max_uses}` : ""} مرة</span>
                        {c.min_order_amount > 0 && (
                          <>
                            <span>•</span>
                            <span>حد أدنى ${c.min_order_amount}</span>
                          </>
                        )}
                        {c.expires_at && (
                          <>
                            <span>•</span>
                            <span>حتى {new Date(c.expires_at).toLocaleDateString("ar")}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`text-2xl font-black ${c.discount_type === "percentage" ? "text-primary" : "text-green-500"}`}>
                      {c.discount_type === "percentage" ? `-${c.discount_value}%` : `-$${c.discount_value}`}
                    </span>
                    <Switch checked={c.is_active} onCheckedChange={v => toggle(c.id, v)} />
                    <Button variant="ghost" size="icon" onClick={() => openEdit(c)}><Pencil className="h-4 w-4" /></Button>
                    <Button variant="ghost" size="icon" className="text-destructive" onClick={() => remove(c.id)}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
          {coupons.length === 0 && (
            <Card className="border-dashed border-2">
              <CardContent className="text-center py-12 text-muted-foreground">
                لا توجد كوبونات. أضف كوبون خصم جديد.
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
};

export default CouponManagement;
