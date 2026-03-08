import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import { Pencil, Plus, Trash2, Tag, Percent } from "lucide-react";

const emptyForm = { name: "", min_quantity: 0, max_quantity: "" as string | number, discount_percentage: 0, is_active: true, sort_order: 0 };

const DiscountTiers = () => {
  const [tiers, setTiers] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState({ ...emptyForm });

  const fetchData = async () => {
    const { data } = await supabase.from("discount_tiers").select("*").order("sort_order");
    setTiers(data || []);
  };

  useEffect(() => { fetchData(); }, []);

  const openAdd = () => { setEditing(null); setForm({ ...emptyForm }); setOpen(true); };
  const openEdit = (t: any) => {
    setEditing(t);
    setForm({ name: t.name, min_quantity: t.min_quantity, max_quantity: t.max_quantity ?? "", discount_percentage: t.discount_percentage, is_active: t.is_active, sort_order: t.sort_order });
    setOpen(true);
  };

  const save = async () => {
    if (!form.name) { toast({ title: "خطأ", description: "يرجى إدخال اسم المستوى", variant: "destructive" }); return; }
    const payload = {
      name: form.name,
      min_quantity: +form.min_quantity,
      max_quantity: form.max_quantity === "" || form.max_quantity === null ? null : +form.max_quantity,
      discount_percentage: +form.discount_percentage,
      is_active: form.is_active,
      sort_order: +form.sort_order,
    };
    const { error } = editing
      ? await supabase.from("discount_tiers").update(payload).eq("id", editing.id)
      : await supabase.from("discount_tiers").insert(payload);
    if (error) { toast({ title: "خطأ", description: error.message, variant: "destructive" }); return; }
    toast({ title: "تم الحفظ" });
    setOpen(false);
    fetchData();
  };

  const toggle = async (id: string, active: boolean) => {
    await supabase.from("discount_tiers").update({ is_active: active }).eq("id", id);
    fetchData();
  };

  const remove = async (id: string) => {
    if (!confirm("حذف هذا المستوى؟")) return;
    await supabase.from("discount_tiers").delete().eq("id", id);
    fetchData();
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center">
              <Tag className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h1 className="text-2xl font-bold">خصومات الكمية</h1>
              <p className="text-muted-foreground text-sm">إدارة مستويات الخصم حسب الكمية المطلوبة</p>
            </div>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button onClick={openAdd}><Plus className="h-4 w-4 ml-2" /> إضافة مستوى</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>{editing ? "تعديل مستوى" : "إضافة مستوى خصم"}</DialogTitle></DialogHeader>
              <div className="space-y-4">
                <div><Label>الاسم</Label><Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="مثال: خصم 10%" /></div>
                <div className="grid grid-cols-2 gap-3">
                  <div><Label>الحد الأدنى للكمية</Label><Input type="number" value={form.min_quantity} onChange={e => setForm({ ...form, min_quantity: +e.target.value })} /></div>
                  <div><Label>الحد الأقصى (فارغ = بلا حد)</Label><Input type="number" value={form.max_quantity} onChange={e => setForm({ ...form, max_quantity: e.target.value === "" ? "" : +e.target.value })} placeholder="بلا حد" /></div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div><Label>نسبة الخصم %</Label><Input type="number" value={form.discount_percentage} onChange={e => setForm({ ...form, discount_percentage: +e.target.value })} /></div>
                  <div><Label>الترتيب</Label><Input type="number" value={form.sort_order} onChange={e => setForm({ ...form, sort_order: +e.target.value })} /></div>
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
          {tiers.map(t => (
            <Card key={t.id} className={`border-border/50 ${!t.is_active ? "opacity-50" : ""}`}>
              <CardContent className="flex items-center justify-between p-4">
                <div className="flex items-center gap-4">
                  <div className={`h-12 w-12 rounded-xl flex items-center justify-center ${+t.discount_percentage > 0 ? "bg-green-500/10" : "bg-muted/30"}`}>
                    <Percent className={`h-5 w-5 ${+t.discount_percentage > 0 ? "text-green-500" : "text-muted-foreground"}`} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold">{t.name}</span>
                      <Badge variant={t.is_active ? "default" : "secondary"}>{t.is_active ? "مفعّل" : "معطّل"}</Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      الكمية: {t.min_quantity}{t.max_quantity ? ` - ${t.max_quantity}` : "+"} وحدة
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`text-2xl font-black ${+t.discount_percentage > 0 ? "text-green-500" : "text-muted-foreground"}`}>
                    {+t.discount_percentage > 0 ? `-${t.discount_percentage}%` : "0%"}
                  </span>
                  <Switch checked={t.is_active} onCheckedChange={v => toggle(t.id, v)} />
                  <Button variant="ghost" size="icon" onClick={() => openEdit(t)}><Pencil className="h-4 w-4" /></Button>
                  <Button variant="ghost" size="icon" className="text-destructive" onClick={() => remove(t.id)}><Trash2 className="h-4 w-4" /></Button>
                </div>
              </CardContent>
            </Card>
          ))}
          {tiers.length === 0 && (
            <Card className="border-dashed border-2"><CardContent className="text-center py-12 text-muted-foreground">لا توجد مستويات خصم. أضف مستوى جديد.</CardContent></Card>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
};

export default DiscountTiers;
