import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { Save, Sparkles, DollarSign, Settings2, Gamepad2 } from "lucide-react";

const serviceTypeOptions = [
  { value: "rank_boost", label: "🏆 Rank Boost", desc: "رفع الرتبة" },
  { value: "trophy_push", label: "🎯 Trophy Push", desc: "دفع الكؤوس" },
  { value: "coaching", label: "🎓 Coaching", desc: "تدريب" },
  { value: "accounts", label: "🛒 Accounts", desc: "حسابات" },
  { value: "farming", label: "⛏️ Farming", desc: "تجميع موارد" },
  { value: "challenge", label: "⚔️ Challenge", desc: "تحديات" },
  { value: "placement", label: "📋 Placement", desc: "تصنيف" },
  { value: "event", label: "🎪 Event", desc: "أحداث" },
];

const pricingTypeOptions = [
  { value: "fixed", label: "💰 ثابت", desc: "سعر واحد لا يتغير" },
  { value: "perUnit", label: "📊 لكل وحدة", desc: "السعر × الكمية" },
  { value: "range", label: "📈 نطاق", desc: "بين حد أدنى وأقصى" },
];

export interface ServiceFormData {
  game_id: string;
  name: string;
  description: string;
  service_type: string;
  pricing_type: string;
  base_price: number;
  min_price: number;
  max_price: number;
  unit_label: string;
  commission_rate: number;
  difficulty_multiplier: number;
  is_dynamic: boolean;
  is_active: boolean;
  sort_order: number;
}

const emptyForm: ServiceFormData = {
  game_id: "",
  name: "",
  description: "",
  service_type: "rank_boost",
  pricing_type: "fixed",
  base_price: 0,
  min_price: 0,
  max_price: 0,
  unit_label: "rank",
  commission_rate: 15,
  difficulty_multiplier: 1.0,
  is_dynamic: true,
  is_active: true,
  sort_order: 0,
};

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing: any;
  games: { id: string; name: string }[];
  onSaved: () => void;
}

export default function ServiceFormDialog({ open, onOpenChange, editing, games, onSaved }: Props) {
  const [form, setForm] = useState<ServiceFormData>({ ...emptyForm });
  const [saving, setSaving] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (open) {
      setStep(0);
      if (editing) {
        setForm({
          game_id: editing.game_id,
          name: editing.name,
          description: editing.description || "",
          service_type: editing.service_type,
          pricing_type: editing.pricing_type,
          base_price: editing.base_price,
          min_price: editing.min_price,
          max_price: editing.max_price || 0,
          unit_label: editing.unit_label || "rank",
          commission_rate: editing.commission_rate,
          difficulty_multiplier: editing.difficulty_multiplier,
          is_dynamic: editing.is_dynamic,
          is_active: editing.is_active,
          sort_order: editing.sort_order,
        });
      } else {
        setForm({ ...emptyForm });
      }
    }
  }, [open, editing]);

  const set = (key: keyof ServiceFormData, val: any) => setForm((f) => ({ ...f, [key]: val }));

  const save = async () => {
    if (!form.game_id || !form.name.trim()) {
      toast({ title: "خطأ", description: "يرجى ملء اللعبة واسم الخدمة", variant: "destructive" });
      return;
    }
    if (!Number.isFinite(form.base_price) || form.base_price <= 0
      || !Number.isFinite(form.min_price) || form.min_price < 0
      || (form.max_price > 0 && form.max_price < form.min_price)
      || !Number.isFinite(form.commission_rate) || form.commission_rate < 0 || form.commission_rate > 100
      || !Number.isFinite(form.difficulty_multiplier) || form.difficulty_multiplier <= 0) {
      toast({
        title: "بيانات التسعير غير صحيحة",
        description: "السعر الأساسي أكبر من صفر، والحدود غير سالبة، والعمولة بين 0 و100%، ومعامل الصعوبة أكبر من صفر.",
        variant: "destructive",
      });
      setStep(1);
      return;
    }
    setSaving(true);
    const payload = {
      ...form,
      max_price: form.max_price || null,
      description: form.description || null,
    };
    const { error } = editing
      ? await supabase.from("services").update(payload).eq("id", editing.id)
      : await supabase.from("services").insert(payload);

    setSaving(false);
    if (error) {
      toast({ title: "خطأ", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: editing ? "تم التعديل ✅" : "تمت الإضافة ✅" });
    onOpenChange(false);
    onSaved();
  };

  const steps = [
    { label: "اللعبة والخدمة", icon: Gamepad2 },
    { label: "التسعير", icon: DollarSign },
    { label: "الإعدادات", icon: Settings2 },
  ];

  const canNext = step === 0 ? form.game_id && form.name.trim() : true;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto p-0">
        <DialogHeader className="p-5 pb-3">
          <DialogTitle className="flex items-center gap-2 text-lg">
            <Sparkles className="text-primary" size={20} />
            {editing ? "تعديل الخدمة" : "إضافة خدمة جديدة"}
          </DialogTitle>
        </DialogHeader>

        {/* Step indicators */}
        <div className="flex items-center gap-1 px-5 pb-3">
          {steps.map((s, i) => (
            <button
              key={i}
              onClick={() => i <= step || editing ? setStep(i) : null}
              className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-all ${
                i === step
                  ? "bg-primary/15 text-primary ring-1 ring-primary/30"
                  : i < step
                  ? "bg-muted text-foreground cursor-pointer hover:bg-muted/80"
                  : "bg-muted/40 text-muted-foreground"
              }`}
            >
              <s.icon size={13} />
              {s.label}
            </button>
          ))}
        </div>

        <Separator />

        <div className="p-5 pt-4 space-y-4 min-h-[280px]">
          {/* Step 0: Game & Service */}
          {step === 0 && (
            <>
              <div className="space-y-1.5">
                <Label className="text-sm font-semibold">اللعبة *</Label>
                <Select value={form.game_id} onValueChange={(v) => set("game_id", v)}>
                  <SelectTrigger className="h-11">
                    <SelectValue placeholder="اختر اللعبة..." />
                  </SelectTrigger>
                  <SelectContent>
                    {games.map((g) => (
                      <SelectItem key={g.id} value={g.id}>
                        <span className="flex items-center gap-2">🎮 {g.name}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-sm font-semibold">اسم الخدمة *</Label>
                <Input
                  className="h-11"
                  value={form.name}
                  onChange={(e) => set("name", e.target.value)}
                  placeholder="مثال: Rank Boost – Bronze → Gold"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-sm font-semibold">الوصف <span className="text-muted-foreground font-normal">(اختياري)</span></Label>
                <Textarea
                  value={form.description}
                  onChange={(e) => set("description", e.target.value)}
                  placeholder="وصف مختصر للخدمة..."
                  rows={2}
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-sm font-semibold">نوع الخدمة</Label>
                <div className="grid grid-cols-2 gap-2">
                  {serviceTypeOptions.map((opt) => (
                    <button
                      key={opt.value}
                      onClick={() => set("service_type", opt.value)}
                      className={`rounded-lg border p-2.5 text-right transition-all text-sm ${
                        form.service_type === opt.value
                          ? "border-primary bg-primary/10 ring-1 ring-primary/30"
                          : "border-border hover:border-primary/40 hover:bg-muted/50"
                      }`}
                    >
                      <span className="font-medium">{opt.label}</span>
                      <p className="text-xs text-muted-foreground mt-0.5">{opt.desc}</p>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* Step 1: Pricing */}
          {step === 1 && (
            <>
              <div className="space-y-1.5">
                <Label className="text-sm font-semibold">نوع التسعير</Label>
                <div className="grid grid-cols-3 gap-2">
                  {pricingTypeOptions.map((opt) => (
                    <button
                      key={opt.value}
                      onClick={() => set("pricing_type", opt.value)}
                      className={`rounded-lg border p-3 text-center transition-all ${
                        form.pricing_type === opt.value
                          ? "border-primary bg-primary/10 ring-1 ring-primary/30"
                          : "border-border hover:border-primary/40"
                      }`}
                    >
                      <span className="text-sm font-medium">{opt.label}</span>
                      <p className="text-[10px] text-muted-foreground mt-1">{opt.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-sm font-semibold">السعر الأساسي ($)</Label>
                  <div className="relative">
                    <DollarSign className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={14} />
                    <Input
                      className="h-11 pr-8"
                      type="number"
                      step="0.5"
                      min="0"
                      value={form.base_price}
                      onChange={(e) => set("base_price", +e.target.value)}
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-sm font-semibold">الحد الأدنى ($)</Label>
                  <Input
                    className="h-11"
                    type="number"
                    step="0.5"
                    min="0"
                    value={form.min_price}
                    onChange={(e) => set("min_price", +e.target.value)}
                  />
                </div>
              </div>

              {form.pricing_type === "range" && (
                <div className="space-y-1.5">
                  <Label className="text-sm font-semibold">الحد الأقصى ($)</Label>
                  <Input
                    className="h-11"
                    type="number"
                    step="0.5"
                    min="0"
                    value={form.max_price}
                    onChange={(e) => set("max_price", +e.target.value)}
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <Label className="text-sm font-semibold">وحدة القياس</Label>
                <Input
                  className="h-11"
                  value={form.unit_label}
                  onChange={(e) => set("unit_label", e.target.value)}
                  placeholder="rank / hour / star / trophy"
                />
                <p className="text-[11px] text-muted-foreground">تظهر للعميل عند اختيار الكمية</p>
              </div>

              {/* Preview */}
              <div className="rounded-lg border border-dashed border-primary/30 bg-primary/5 p-3">
                <p className="text-xs text-muted-foreground mb-1">معاينة السعر</p>
                <p className="text-lg font-bold text-primary font-mono">
                  ${form.base_price}
                  {form.pricing_type === "perUnit" && <span className="text-sm text-muted-foreground"> / {form.unit_label}</span>}
                  {form.pricing_type === "range" && form.max_price > 0 && (
                    <span className="text-sm text-muted-foreground"> – ${form.max_price}</span>
                  )}
                </p>
              </div>
            </>
          )}

          {/* Step 2: Settings */}
          {step === 2 && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-sm font-semibold">عمولة المنصة (%)</Label>
                  <Input
                    className="h-11"
                    type="number"
                    step="1"
                    min="0"
                    max="100"
                    value={form.commission_rate}
                    onChange={(e) => set("commission_rate", +e.target.value)}
                  />
                  <div className="flex gap-1.5 mt-1">
                    {[15, 18, 20].map((v) => (
                      <Badge
                        key={v}
                        variant={form.commission_rate === v ? "default" : "outline"}
                        className="cursor-pointer text-[10px] px-2"
                        onClick={() => set("commission_rate", v)}
                      >
                        {v}%
                      </Badge>
                    ))}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-sm font-semibold">معامل الصعوبة</Label>
                  <Input
                    className="h-11"
                    type="number"
                    step="0.1"
                    min="1"
                    max="3"
                    value={form.difficulty_multiplier}
                    onChange={(e) => set("difficulty_multiplier", +e.target.value)}
                  />
                  <div className="flex gap-1.5 mt-1">
                    {[1.0, 1.5, 2.0].map((v) => (
                      <Badge
                        key={v}
                        variant={form.difficulty_multiplier === v ? "default" : "outline"}
                        className="cursor-pointer text-[10px] px-2"
                        onClick={() => set("difficulty_multiplier", v)}
                      >
                        ×{v}
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-sm font-semibold">ترتيب العرض</Label>
                <Input
                  className="h-11"
                  type="number"
                  min="0"
                  value={form.sort_order}
                  onChange={(e) => set("sort_order", +e.target.value)}
                />
              </div>

              <Separator />

              <div className="space-y-3">
                <div className="flex items-center justify-between rounded-lg border p-3">
                  <div>
                    <p className="text-sm font-semibold">تسعير ديناميكي</p>
                    <p className="text-[11px] text-muted-foreground">السعر يتأثر بالإضافات والمعدّلات</p>
                  </div>
                  <Switch checked={form.is_dynamic} onCheckedChange={(v) => set("is_dynamic", v)} />
                </div>
                <div className="flex items-center justify-between rounded-lg border p-3">
                  <div>
                    <p className="text-sm font-semibold">الخدمة نشطة</p>
                    <p className="text-[11px] text-muted-foreground">تظهر للعملاء في البوت والموقع</p>
                  </div>
                  <Switch checked={form.is_active} onCheckedChange={(v) => set("is_active", v)} />
                </div>
              </div>

              {/* Summary */}
              <div className="rounded-lg border bg-muted/30 p-3 space-y-1.5">
                <p className="text-xs font-semibold text-muted-foreground">ملخص الخدمة</p>
                <p className="text-sm font-medium">{form.name || "—"}</p>
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant="outline" className="text-[10px]">{games.find(g => g.id === form.game_id)?.name || "—"}</Badge>
                  <Badge variant="outline" className="text-[10px]">${form.base_price}</Badge>
                  <Badge variant="outline" className="text-[10px]">عمولة {form.commission_rate}%</Badge>
                  <Badge variant="outline" className="text-[10px]">×{form.difficulty_multiplier}</Badge>
                  {form.is_dynamic && <Badge className="text-[10px] bg-primary/20 text-primary border-0">ديناميكي</Badge>}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <Separator />
        <div className="flex items-center justify-between p-4">
          {step > 0 ? (
            <Button variant="ghost" size="sm" onClick={() => setStep(step - 1)}>
              السابق
            </Button>
          ) : (
            <div />
          )}
          {step < 2 ? (
            <Button size="sm" disabled={!canNext} onClick={() => setStep(step + 1)}>
              التالي
            </Button>
          ) : (
            <Button size="sm" disabled={saving} onClick={save} className="gap-2">
              <Save size={14} />
              {saving ? "جاري الحفظ..." : "حفظ الخدمة"}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
