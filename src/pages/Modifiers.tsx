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
import { Pencil, Plus, Trash2, Zap } from "lucide-react";

const emptyForm = { name: "", name_ar: "", description: "", percentage_increase: 10, is_active: true, sort_order: 0 };

const Modifiers = () => {
  const [modifiers, setModifiers] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState({ ...emptyForm });

  const fetchData = async () => {
    const { data } = await supabase.from("dynamic_modifiers").select("*").order("sort_order");
    setModifiers(data || []);
  };

  useEffect(() => { fetchData(); }, []);

  const openAdd = () => { setEditing(null); setForm({ ...emptyForm }); setOpen(true); };
  const openEdit = (m: any) => {
    setEditing(m);
    setForm({ name: m.name, name_ar: m.name_ar || "", description: m.description || "", percentage_increase: m.percentage_increase, is_active: m.is_active, sort_order: m.sort_order });
    setOpen(true);
  };

  const save = async () => {
    if (!form.name) { toast({ title: "خطأ", description: "يرجى إدخال اسم المعدّل", variant: "destructive" }); return; }
    const { error } = editing
      ? await supabase.from("dynamic_modifiers").update(form).eq("id", editing.id)
      : await supabase.from("dynamic_modifiers").insert(form);
    if (error) { toast({ title: "خطأ", description: error.message, variant: "destructive" }); return; }
    toast({ title: "تم الحفظ" });
    setOpen(false);
    fetchData();
  };

  const toggle = async (id: string, active: boolean) => {
    await supabase.from("dynamic_modifiers").update({ is_active: active }).eq("id", id);
    fetchData();
  };

  const del = async (id: string) => {
    await supabase.from("dynamic_modifiers").delete().eq("id", id);
    toast({ title: "تم الحذف" });
    fetchData();
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-3xl font-bold flex items-center gap-3">
              <Zap className="text-gaming-orange" />
              إدارة المعدّلات الديناميكية
            </h1>
            <p className="text-muted-foreground">Express, Duo, StreamProof, High Risk – تحكم كامل بالإضافات</p>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button onClick={openAdd} className="gap-2"><Plus size={16} /> إضافة معدّل</Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>{editing ? "تعديل المعدّل" : "إضافة معدّل جديد"}</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 pt-2">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label>الاسم (EN) *</Label>
                    <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Express" />
                  </div>
                  <div className="space-y-1">
                    <Label>الاسم بالعربي</Label>
                    <Input value={form.name_ar} onChange={(e) => setForm({ ...form, name_ar: e.target.value })} placeholder="توصيل سريع" />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label>الوصف</Label>
                  <Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="وصف الإضافة..." />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label>نسبة الزيادة %</Label>
                    <Input type="number" min={0} max={200} value={form.percentage_increase} onChange={(e) => setForm({ ...form, percentage_increase: +e.target.value })} />
                  </div>
                  <div className="space-y-1">
                    <Label>الترتيب</Label>
                    <Input type="number" min={0} value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: +e.target.value })} />
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Switch checked={form.is_active} onCheckedChange={(v) => setForm({ ...form, is_active: v })} />
                  <Label>نشط</Label>
                </div>
                <Button onClick={save} className="w-full">حفظ المعدّل</Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {modifiers.map((m) => (
            <Card key={m.id} className={`border-border/50 transition-all ${m.is_active ? "bg-card/80" : "opacity-60 bg-muted/20"}`}>
              <CardContent className="p-5">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-gaming-orange/10">
                      <Zap size={20} className="text-gaming-orange" />
                    </div>
                    <div>
                      <p className="font-bold">{m.name_ar || m.name}</p>
                      <p className="text-xs text-muted-foreground">{m.name}</p>
                    </div>
                  </div>
                  <Badge className={`text-lg font-display font-bold px-3 py-1 ${m.is_active ? "bg-gaming-orange text-black" : "bg-muted text-muted-foreground"}`}>
                    +{m.percentage_increase}%
                  </Badge>
                </div>
                {m.description && <p className="text-sm text-muted-foreground mt-3">{m.description}</p>}
                <div className="flex items-center justify-between mt-4">
                  <div className="flex items-center gap-2">
                    <Switch checked={m.is_active} onCheckedChange={(v) => toggle(m.id, v)} />
                    <span className="text-sm text-muted-foreground">{m.is_active ? "نشط" : "معطّل"}</span>
                  </div>
                  <div className="flex gap-1">
                    <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => openEdit(m)}><Pencil size={13} /></Button>
                    <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => del(m.id)}><Trash2 size={13} /></Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {modifiers.length === 0 && (
          <Card className="border-dashed border-2 border-border">
            <CardContent className="flex flex-col items-center justify-center py-16 gap-4 text-center">
              <Zap size={40} className="text-muted-foreground/40" />
              <p className="text-muted-foreground">لا توجد معدّلات بعد. أضف الأولى!</p>
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
};

export default Modifiers;
