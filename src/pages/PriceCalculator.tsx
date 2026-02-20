import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Calculator, Zap, TrendingUp, Clock, DollarSign, ChevronUp } from "lucide-react";

const PriceCalculator = () => {
  const [games, setGames] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [modifiers, setModifiers] = useState<any[]>([]);
  const [selectedGame, setSelectedGame] = useState("");
  const [selectedService, setSelectedService] = useState<any>(null);
  const [selectedModifiers, setSelectedModifiers] = useState<string[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [isAnimating, setIsAnimating] = useState(false);

  const MIN_ORDER = 5;

  useEffect(() => {
    const load = async () => {
      const [{ data: g }, { data: m }] = await Promise.all([
        supabase.from("games").select("id, name").eq("is_active", true).order("name"),
        supabase.from("dynamic_modifiers").select("*").eq("is_active", true).order("sort_order"),
      ]);
      setGames(g || []);
      setModifiers(m || []);
    };
    load();
  }, []);

  useEffect(() => {
    if (!selectedGame) return;
    supabase
      .from("services")
      .select("*")
      .eq("game_id", selectedGame)
      .eq("is_active", true)
      .order("sort_order")
      .then(({ data }) => setServices(data || []));
    setSelectedService(null);
    setSelectedModifiers([]);
    setQuantity(1);
  }, [selectedGame]);

  const toggleModifier = (id: string) => {
    setIsAnimating(true);
    setTimeout(() => setIsAnimating(false), 400);
    setSelectedModifiers((prev) => prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id]);
  };

  // ---- Pricing Logic ----
  const computePrice = () => {
    if (!selectedService) return null;

    const base = +selectedService.base_price * quantity * +selectedService.difficulty_multiplier;
    const activeModifiers = modifiers.filter((m) => selectedModifiers.includes(m.id));
    const totalModPct = activeModifiers.reduce((acc, m) => acc + +m.percentage_increase, 0);
    const modAmount = base * (totalModPct / 100);
    const rawFinal = base + modAmount;
    const finalPrice = Math.max(rawFinal, MIN_ORDER);

    const commRate = +selectedService.commission_rate / 100;
    const commissionAmount = finalPrice * commRate;
    const boosterProfit = finalPrice - commissionAmount;

    const estHours = Math.ceil(quantity * +selectedService.difficulty_multiplier * (selectedModifiers.length > 0 ? 0.8 : 1) * 6);

    return {
      base,
      modAmount,
      modPct: totalModPct,
      finalPrice,
      commissionAmount,
      boosterProfit,
      commRate: +selectedService.commission_rate,
      estHours,
      activeModifiers,
    };
  };

  const calc = computePrice();

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-3xl font-bold flex items-center gap-3">
            <Calculator className="text-primary" />
            حاسبة الأسعار الذكية
          </h1>
          <p className="text-muted-foreground">احسب السعر النهائي مع الإضافات الديناميكية قبل الطلب</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Selector Panel */}
          <div className="space-y-5">
            {/* Game */}
            <Card className="border-border/50 bg-card/80">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">1️⃣ اختر اللعبة</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-2">
                  {games.map((g) => (
                    <button
                      key={g.id}
                      onClick={() => setSelectedGame(g.id)}
                      className={`p-3 rounded-lg border text-sm font-medium transition-all ${
                        selectedGame === g.id
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border bg-muted/30 hover:border-primary/50"
                      }`}
                    >
                      🎮 {g.name}
                    </button>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Service */}
            {selectedGame && (
              <Card className="border-border/50 bg-card/80">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">2️⃣ اختر الخدمة</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {services.map((s) => (
                    <button
                      key={s.id}
                      onClick={() => { setSelectedService(s); setSelectedModifiers([]); }}
                      className={`w-full p-3 rounded-lg border text-sm text-right transition-all ${
                        selectedService?.id === s.id
                          ? "border-primary bg-primary/10"
                          : "border-border bg-muted/20 hover:border-primary/40"
                      }`}
                    >
                      <div className="flex justify-between items-center">
                        <span className="font-medium">{s.name}</span>
                        <span className="text-gaming-green font-mono">${+s.base_price}</span>
                      </div>
                      <div className="text-xs text-muted-foreground mt-0.5">
                        لكل {s.unit_label} · عمولة {s.commission_rate}%
                      </div>
                    </button>
                  ))}
                </CardContent>
              </Card>
            )}

            {/* Quantity */}
            {selectedService && (
              <Card className="border-border/50 bg-card/80">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">3️⃣ الكمية / عدد الوحدات</CardTitle>
                </CardHeader>
                <CardContent className="flex items-center gap-4">
                  <Button variant="outline" size="icon" onClick={() => setQuantity(Math.max(1, quantity - 1))}>−</Button>
                  <Input
                    type="number"
                    min={1}
                    value={quantity}
                    onChange={(e) => setQuantity(Math.max(1, +e.target.value))}
                    className="w-24 text-center text-lg font-bold"
                  />
                  <Button variant="outline" size="icon" onClick={() => setQuantity(quantity + 1)}>+</Button>
                  <span className="text-muted-foreground text-sm">{selectedService.unit_label}</span>
                </CardContent>
              </Card>
            )}

            {/* Modifiers */}
            {selectedService && selectedService.is_dynamic && (
              <Card className="border-border/50 bg-card/80">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">4️⃣ الإضافات (اختياري)</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {modifiers.map((m) => (
                    <div
                      key={m.id}
                      onClick={() => toggleModifier(m.id)}
                      className={`flex items-center justify-between p-3 rounded-lg border cursor-pointer transition-all ${
                        selectedModifiers.includes(m.id)
                          ? "border-gaming-orange bg-gaming-orange/10"
                          : "border-border hover:border-gaming-orange/40"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <Checkbox checked={selectedModifiers.includes(m.id)} onCheckedChange={() => toggleModifier(m.id)} />
                        <div>
                          <p className="text-sm font-medium">{m.name_ar || m.name} <span className="text-muted-foreground">({m.name})</span></p>
                          <p className="text-xs text-muted-foreground">{m.description}</p>
                        </div>
                      </div>
                      <Badge className={`${selectedModifiers.includes(m.id) ? "bg-gaming-orange text-black" : "bg-muted text-muted-foreground"}`}>
                        +{m.percentage_increase}%
                      </Badge>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}
          </div>

          {/* Price Result Panel */}
          <div className="lg:sticky lg:top-6 h-fit space-y-4">
            {!calc ? (
              <Card className="border-dashed border-2 border-primary/30 bg-primary/5 min-h-80">
                <CardContent className="flex flex-col items-center justify-center h-80 text-center gap-4">
                  <Calculator size={48} className="text-primary/40" />
                  <p className="text-muted-foreground">اختر اللعبة والخدمة لحساب السعر</p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-4">
                {/* Main Price Card */}
                <Card className={`border-primary bg-gradient-to-br from-primary/10 to-primary/5 transition-all duration-300 ${isAnimating ? "scale-[1.02]" : "scale-100"}`}>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm text-muted-foreground">السعر النهائي</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className={`text-5xl font-display font-black text-primary transition-all duration-300 ${isAnimating ? "text-gaming-orange" : ""}`}>
                      ${calc.finalPrice.toFixed(2)}
                    </div>
                    {calc.finalPrice === MIN_ORDER && (
                      <Badge className="bg-gaming-orange/20 text-gaming-orange border-0 text-xs">⚠️ الحد الأدنى للطلب $5</Badge>
                    )}

                    {/* Breakdown */}
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between text-muted-foreground">
                        <span>السعر الأساسي ({quantity} × ${+selectedService.base_price} × ×{+selectedService.difficulty_multiplier})</span>
                        <span className="font-mono">${calc.base.toFixed(2)}</span>
                      </div>
                      {calc.activeModifiers.map((m: any) => (
                        <div key={m.id} className="flex justify-between text-gaming-orange">
                          <span className="flex items-center gap-1"><ChevronUp size={12} /> {m.name} (+{m.percentage_increase}%)</span>
                          <span className="font-mono">+${(calc.base * m.percentage_increase / 100).toFixed(2)}</span>
                        </div>
                      ))}
                      {calc.modPct > 0 && (
                        <div className="flex justify-between font-medium text-gaming-orange border-t border-gaming-orange/20 pt-2">
                          <span>إجمالي الإضافات (+{calc.modPct}%)</span>
                          <span className="font-mono">+${calc.modAmount.toFixed(2)}</span>
                        </div>
                      )}
                    </div>

                    {/* Progress bar showing modifier increase */}
                    {calc.modPct > 0 && (
                      <div className="space-y-1">
                        <div className="flex justify-between text-xs text-muted-foreground">
                          <span>نسبة الزيادة</span>
                          <span>+{calc.modPct}%</span>
                        </div>
                        <div className="h-2 bg-muted rounded-full overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-primary to-gaming-orange rounded-full transition-all duration-500"
                            style={{ width: `${Math.min(calc.modPct, 100)}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Commission Breakdown */}
                <Card className="border-border/50 bg-card/80">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">تفاصيل العمولة والأرباح</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <DollarSign size={16} className="text-gaming-orange" />
                        <span className="text-sm">عمولة المنصة ({calc.commRate}%)</span>
                      </div>
                      <span className="font-mono text-gaming-orange font-bold">${calc.commissionAmount.toFixed(2)}</span>
                    </div>
                    <Separator />
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <TrendingUp size={16} className="text-gaming-green" />
                        <span className="text-sm">أرباح البوستر</span>
                      </div>
                      <span className="font-mono text-gaming-green font-bold">${calc.boosterProfit.toFixed(2)}</span>
                    </div>
                    <Separator />
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Clock size={16} className="text-primary" />
                        <span className="text-sm">الوقت المتوقع للإنجاز</span>
                      </div>
                      <span className="font-mono text-primary font-bold">~{calc.estHours}h</span>
                    </div>
                  </CardContent>
                </Card>

                {/* Active Modifiers Summary */}
                {calc.activeModifiers.length > 0 && (
                  <Card className="border-gaming-orange/30 bg-gaming-orange/5">
                    <CardContent className="p-4">
                      <p className="text-xs text-gaming-orange font-medium mb-2">الإضافات المفعّلة:</p>
                      <div className="flex flex-wrap gap-2">
                        {calc.activeModifiers.map((m: any) => (
                          <Badge key={m.id} className="bg-gaming-orange text-black text-xs">
                            <Zap size={10} className="mr-1" />
                            {m.name} +{m.percentage_increase}%
                          </Badge>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* CTA */}
                <Button className="w-full text-lg py-6 font-bold" size="lg">
                  🚀 إنشاء الطلب بـ ${calc.finalPrice.toFixed(2)}
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default PriceCalculator;
