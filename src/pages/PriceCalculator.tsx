import { useEffect, useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getGameImage } from "@/lib/gameImages";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import { Slider } from "@/components/ui/slider";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { motion, AnimatePresence } from "framer-motion";
import {
  Calculator, Zap, TrendingUp, Clock, DollarSign, ChevronUp, ChevronDown,
  Gamepad2, BarChart2, Sparkles, Check, ArrowLeft, ArrowRight, Receipt,
  Target, Shield, Star, Copy
} from "lucide-react";
import { toast } from "sonner";

const PriceCalculator = () => {
  const [games, setGames] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [modifiers, setModifiers] = useState<any[]>([]);
  const [selectedGame, setSelectedGame] = useState("");
  const [selectedService, setSelectedService] = useState<any>(null);
  const [selectedModifiers, setSelectedModifiers] = useState<string[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState("");
  const [showComparison, setShowComparison] = useState(false);

  const MIN_ORDER = 5;

  // Current step (auto-calculated)
  const currentStep = !selectedGame ? 1 : !selectedService ? 2 : 3;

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
    setNotes("");
  }, [selectedGame]);

  const toggleModifier = (id: string) => {
    setSelectedModifiers((prev) => prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id]);
  };

  const computePrice = (svc?: any, qty?: number, mods?: string[]) => {
    const service = svc || selectedService;
    const q = qty ?? quantity;
    const selMods = mods ?? selectedModifiers;
    if (!service) return null;

    const base = +service.base_price * q * +service.difficulty_multiplier;
    const activeModifiers = modifiers.filter((m) => selMods.includes(m.id));
    const totalModPct = activeModifiers.reduce((acc: number, m: any) => acc + +m.percentage_increase, 0);
    const modAmount = base * (totalModPct / 100);
    const rawFinal = base + modAmount;
    const finalPrice = Math.max(rawFinal, MIN_ORDER);
    const commRate = +service.commission_rate / 100;
    const commissionAmount = finalPrice * commRate;
    const boosterProfit = finalPrice - commissionAmount;
    const estHours = Math.ceil(q * +service.difficulty_multiplier * (selMods.length > 0 ? 0.8 : 1) * 6);
    const perUnit = q > 0 ? finalPrice / q : 0;
    const savingsVsMax = service.max_price ? Math.max(0, +service.max_price - finalPrice) : 0;

    return { base, modAmount, modPct: totalModPct, finalPrice, commissionAmount, boosterProfit, commRate: +service.commission_rate, estHours, activeModifiers, perUnit, savingsVsMax };
  };

  const calc = computePrice();

  const comparisonData = useMemo(() => {
    if (!selectedGame || services.length === 0) return [];
    return services.map((svc) => {
      const result = computePrice(svc, quantity, selectedModifiers);
      return { service: svc, ...result };
    });
  }, [selectedGame, services, quantity, selectedModifiers, modifiers]);

  const selectedGameName = games.find(g => g.id === selectedGame)?.name || "";
  const gameImg = getGameImage(selectedGameName);
  const maxQuantity = selectedService?.max_price ? Math.ceil(+selectedService.max_price / +selectedService.base_price) : 50;

  const stepLabels = ["اللعبة", "الخدمة", "التفاصيل", "الملخص"];

  const copyReceipt = () => {
    if (!calc || !selectedService) return;
    const text = `🎮 ${selectedGameName}\n⚡ ${selectedService.name}\n📊 الكمية: ${quantity} ${selectedService.unit_label}\n💰 السعر: $${calc.finalPrice.toFixed(2)}\n⏱ الوقت: ~${calc.estHours} ساعة${notes ? `\n📝 ملاحظات: ${notes}` : ""}`;
    navigator.clipboard.writeText(text);
    toast.success("تم نسخ الملخص");
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 border border-primary/20">
            <Calculator className="h-7 w-7 text-primary" />
          </div>
          <div className="flex-1">
            <h1 className="font-display text-3xl font-bold">حاسبة الأسعار الذكية</h1>
            <p className="text-muted-foreground text-sm">احسب السعر النهائي بخطوات بسيطة</p>
          </div>
          {/* Live price badge */}
          {calc && (
            <motion.div
              key={calc.finalPrice}
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="hidden md:flex items-center gap-2 px-5 py-3 rounded-2xl bg-primary/10 border border-primary/30"
            >
              <DollarSign className="h-5 w-5 text-primary" />
              <span className="font-display text-2xl font-black text-primary">${calc.finalPrice.toFixed(2)}</span>
            </motion.div>
          )}
        </motion.div>

        {/* Progress Steps */}
        <div className="flex items-center justify-center gap-1 px-4">
          {stepLabels.map((label, i) => {
            const stepNum = i + 1;
            const isActive = currentStep >= stepNum || (stepNum === 4 && calc);
            const isCurrent = currentStep === stepNum || (stepNum === 4 && calc && currentStep === 3);
            return (
              <div key={i} className="flex items-center gap-1 flex-1">
                <div className="flex flex-col items-center flex-1">
                  <motion.div
                    animate={{ scale: isCurrent ? 1.1 : 1 }}
                    className={`h-10 w-10 rounded-full flex items-center justify-center text-sm font-bold transition-all ${
                      isActive
                        ? "bg-primary text-primary-foreground shadow-[0_0_15px_hsl(var(--primary)/0.4)]"
                        : "bg-muted/50 text-muted-foreground border border-border/50"
                    }`}
                  >
                    {isActive && stepNum < currentStep ? <Check className="h-4 w-4" /> : stepNum}
                  </motion.div>
                  <span className={`text-xs mt-1.5 ${isActive ? "text-primary font-medium" : "text-muted-foreground"}`}>{label}</span>
                </div>
                {i < 3 && (
                  <div className={`h-0.5 flex-1 rounded-full mt-[-14px] transition-all ${isActive && stepNum < currentStep ? "bg-primary" : "bg-border/50"}`} />
                )}
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          {/* Left Panel - 3 cols */}
          <div className="lg:col-span-3 space-y-5">
            {/* Step 1: Game Selection */}
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
              <Card className={`border-border/50 bg-card/80 overflow-hidden transition-all ${currentStep === 1 ? "ring-2 ring-primary/30" : ""}`}>
                <CardHeader className="pb-3 bg-gradient-to-l from-primary/5 to-transparent">
                  <CardTitle className="text-base flex items-center gap-2">
                    <div className="h-6 w-6 rounded-full bg-primary/20 flex items-center justify-center text-xs font-bold text-primary">1</div>
                    <Gamepad2 className="h-5 w-5 text-primary" />
                    اختر اللعبة
                    {selectedGame && <Badge variant="outline" className="mr-auto text-xs text-primary border-primary/30">{selectedGameName}</Badge>}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                    {games.map((g) => {
                      const img = getGameImage(g.name);
                      const isSelected = selectedGame === g.id;
                      return (
                        <motion.button
                          key={g.id}
                          whileHover={{ scale: 1.04, y: -2 }}
                          whileTap={{ scale: 0.96 }}
                          onClick={() => setSelectedGame(g.id)}
                          className={`relative flex flex-col items-center gap-2.5 p-4 rounded-xl border-2 transition-all duration-200 ${
                            isSelected
                              ? "border-primary bg-primary/10 shadow-[0_0_25px_hsl(var(--primary)/0.25)]"
                              : "border-border/50 bg-muted/20 hover:border-primary/40 hover:bg-muted/40"
                          }`}
                        >
                          <div className={`relative h-14 w-14 flex items-center justify-center rounded-xl transition-all ${isSelected ? "bg-primary/10" : "bg-background/50"}`}>
                            {img ? (
                              <img src={img} alt={g.name} className={`h-11 w-11 object-contain transition-all duration-300 ${isSelected ? "scale-110 drop-shadow-[0_0_12px_hsl(var(--primary)/0.5)]" : ""}`} />
                            ) : (
                              <Gamepad2 className={`h-8 w-8 ${isSelected ? "text-primary" : "text-muted-foreground"}`} />
                            )}
                          </div>
                          <span className={`text-xs font-medium text-center leading-tight ${isSelected ? "text-primary" : "text-foreground"}`}>{g.name}</span>
                          {isSelected && (
                            <motion.div
                              layoutId="game-check"
                              className="absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full bg-primary flex items-center justify-center shadow-[0_0_10px_hsl(var(--primary)/0.6)]"
                            >
                              <Check className="h-3 w-3 text-primary-foreground" />
                            </motion.div>
                          )}
                        </motion.button>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            </motion.div>

            {/* Step 2: Service Selection */}
            <AnimatePresence mode="wait">
              {selectedGame && (
                <motion.div key="services" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }} transition={{ duration: 0.3 }}>
                  <Card className={`border-border/50 bg-card/80 overflow-hidden transition-all ${currentStep === 2 ? "ring-2 ring-primary/30" : ""}`}>
                    <CardHeader className="pb-3 bg-gradient-to-l from-primary/5 to-transparent">
                      <CardTitle className="text-base flex items-center gap-2">
                        <div className="h-6 w-6 rounded-full bg-primary/20 flex items-center justify-center text-xs font-bold text-primary">2</div>
                        <Zap className="h-5 w-5 text-primary" />
                        اختر الخدمة
                        {gameImg && <img src={gameImg} alt="" className="h-5 w-5 object-contain mr-auto opacity-50" />}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      {services.length === 0 ? (
                        <div className="text-center py-8">
                          <Target className="h-10 w-10 text-muted-foreground/30 mx-auto mb-2" />
                          <p className="text-muted-foreground text-sm">لا توجد خدمات متاحة لهذه اللعبة</p>
                        </div>
                      ) : services.map((s, i) => {
                        const isSelected = selectedService?.id === s.id;
                        const svcCalc = computePrice(s, 1, []);
                        return (
                          <motion.button
                            key={s.id}
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: i * 0.05 }}
                            whileHover={{ x: -4 }}
                            onClick={() => { setSelectedService(s); setSelectedModifiers([]); setQuantity(1); setNotes(""); }}
                            className={`w-full p-4 rounded-xl border-2 text-right transition-all ${
                              isSelected
                                ? "border-primary bg-primary/10 shadow-[0_0_20px_hsl(var(--primary)/0.15)]"
                                : "border-border/50 bg-muted/10 hover:border-primary/30 hover:bg-muted/20"
                            }`}
                          >
                            <div className="flex justify-between items-center">
                              <div className="flex items-center gap-3">
                                <div className={`h-10 w-10 rounded-xl flex items-center justify-center transition-all ${isSelected ? "bg-primary/20" : "bg-muted/40"}`}>
                                  <Zap className={`h-5 w-5 ${isSelected ? "text-primary" : "text-muted-foreground"}`} />
                                </div>
                                <div className="text-right">
                                  <span className="font-medium text-sm block">{s.name}</span>
                                  <span className="text-xs text-muted-foreground">لكل {s.unit_label}</span>
                                </div>
                              </div>
                              <div className="text-left">
                                <span className="font-mono font-bold text-primary text-xl block">${+s.base_price}</span>
                                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                  <span>×{+s.difficulty_multiplier}</span>
                                  <span className="h-1 w-1 rounded-full bg-muted-foreground/30" />
                                  <span>{s.commission_rate}%</span>
                                </div>
                              </div>
                            </div>
                            {isSelected && (
                              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} className="mt-3 pt-3 border-t border-primary/20">
                                <div className="flex items-center gap-4 text-xs">
                                  <div className="flex items-center gap-1 text-primary">
                                    <Shield className="h-3.5 w-3.5" />
                                    <span>حماية كاملة</span>
                                  </div>
                                  <div className="flex items-center gap-1 text-primary">
                                    <Clock className="h-3.5 w-3.5" />
                                    <span>~{svcCalc?.estHours || 6}h</span>
                                  </div>
                                  <div className="flex items-center gap-1 text-primary">
                                    <Star className="h-3.5 w-3.5" />
                                    <span>محترفين</span>
                                  </div>
                                </div>
                              </motion.div>
                            )}
                          </motion.button>
                        );
                      })}
                    </CardContent>
                  </Card>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Step 3: Quantity + Modifiers + Notes */}
            <AnimatePresence mode="wait">
              {selectedService && (
                <motion.div key="details" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }} transition={{ duration: 0.3 }} className="space-y-5">
                  {/* Quantity */}
                  <Card className="border-border/50 bg-card/80 overflow-hidden ring-2 ring-primary/20">
                    <CardHeader className="pb-3 bg-gradient-to-l from-primary/5 to-transparent">
                      <CardTitle className="text-base flex items-center gap-2">
                        <div className="h-6 w-6 rounded-full bg-primary/20 flex items-center justify-center text-xs font-bold text-primary">3</div>
                        <Sparkles className="h-5 w-5 text-primary" />
                        حدد الكمية
                        <Badge variant="outline" className="mr-auto text-xs">{selectedService.unit_label}</Badge>
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-6">
                      {/* Animated quantity display with live price */}
                      <div className="flex items-center justify-center gap-6">
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-12 w-12 rounded-xl border-2 border-primary/30 hover:bg-primary/10"
                          onClick={() => setQuantity(Math.max(1, quantity - 1))}
                        >
                          <ChevronDown className="h-5 w-5" />
                        </Button>
                        <div className="text-center min-w-[120px]">
                          <motion.div
                            key={quantity}
                            initial={{ scale: 1.3, opacity: 0.4 }}
                            animate={{ scale: 1, opacity: 1 }}
                            transition={{ type: "spring", stiffness: 300, damping: 20 }}
                            className="font-display text-6xl font-black text-primary drop-shadow-[0_0_10px_hsl(var(--primary)/0.3)]"
                          >
                            {quantity}
                          </motion.div>
                          <p className="text-muted-foreground text-sm mt-0.5">{selectedService.unit_label}</p>
                        </div>
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-12 w-12 rounded-xl border-2 border-primary/30 hover:bg-primary/10"
                          onClick={() => setQuantity(Math.min(maxQuantity, quantity + 1))}
                        >
                          <ChevronUp className="h-5 w-5" />
                        </Button>
                      </div>

                      {/* Slider with price labels */}
                      <div className="px-3 space-y-3">
                        <Slider
                          value={[quantity]}
                          onValueChange={([val]) => setQuantity(val)}
                          min={1}
                          max={maxQuantity}
                          step={1}
                          className="w-full"
                        />
                        <div className="flex justify-between text-xs text-muted-foreground">
                          <div>
                            <span className="block">1 {selectedService.unit_label}</span>
                            <span className="text-primary font-mono">${(+selectedService.base_price * +selectedService.difficulty_multiplier).toFixed(0)}</span>
                          </div>
                          <div className="text-center">
                            <span className="block">{Math.floor(maxQuantity / 2)}</span>
                            <span className="text-primary font-mono">${(+selectedService.base_price * Math.floor(maxQuantity / 2) * +selectedService.difficulty_multiplier).toFixed(0)}</span>
                          </div>
                          <div className="text-left">
                            <span className="block">{maxQuantity}</span>
                            <span className="text-primary font-mono">${(+selectedService.base_price * maxQuantity * +selectedService.difficulty_multiplier).toFixed(0)}</span>
                          </div>
                        </div>
                      </div>

                      {/* Quick amounts */}
                      <div className="flex flex-wrap gap-2 justify-center">
                        {[1, 2, 3, 5, 10, 15, 20, 30].filter(v => v <= maxQuantity).map((v) => (
                          <Button
                            key={v}
                            variant={quantity === v ? "default" : "outline"}
                            size="sm"
                            onClick={() => setQuantity(v)}
                            className={`min-w-[52px] transition-all ${quantity === v ? "glow-primary shadow-[0_0_10px_hsl(var(--primary)/0.3)]" : "border-border/50 hover:border-primary/40"}`}
                          >
                            {v}
                          </Button>
                        ))}
                      </div>

                      {/* Per unit cost */}
                      {calc && (
                        <motion.div
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          className="flex items-center justify-center gap-4 p-3 rounded-xl bg-muted/30 border border-border/30"
                        >
                          <div className="text-center">
                            <span className="text-xs text-muted-foreground block">لكل وحدة</span>
                            <span className="font-mono font-bold text-foreground">${calc.perUnit.toFixed(2)}</span>
                          </div>
                          <Separator orientation="vertical" className="h-8 bg-border/50" />
                          <div className="text-center">
                            <span className="text-xs text-muted-foreground block">الإجمالي</span>
                            <span className="font-mono font-bold text-primary">${calc.finalPrice.toFixed(2)}</span>
                          </div>
                          <Separator orientation="vertical" className="h-8 bg-border/50" />
                          <div className="text-center">
                            <span className="text-xs text-muted-foreground block">الوقت</span>
                            <span className="font-mono font-bold text-foreground">~{calc.estHours}h</span>
                          </div>
                        </motion.div>
                      )}
                    </CardContent>
                  </Card>

                  {/* Modifiers */}
                  {selectedService.is_dynamic && modifiers.length > 0 && (
                    <Card className="border-border/50 bg-card/80 overflow-hidden">
                      <CardHeader className="pb-3 bg-gradient-to-l from-accent/5 to-transparent">
                        <CardTitle className="text-base flex items-center gap-2">
                          <Zap className="h-5 w-5 text-primary" />
                          إضافات اختيارية
                          {selectedModifiers.length > 0 && (
                            <Badge className="bg-primary/20 text-primary border-primary/30 text-xs mr-auto">{selectedModifiers.length} مفعّلة</Badge>
                          )}
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-2.5">
                        {modifiers.map((m) => {
                          const isActive = selectedModifiers.includes(m.id);
                          const addedCost = calc ? (calc.base * +m.percentage_increase / 100) : 0;
                          return (
                            <motion.div
                              key={m.id}
                              whileHover={{ x: -3 }}
                              onClick={() => toggleModifier(m.id)}
                              className={`flex items-center justify-between p-4 rounded-xl border-2 cursor-pointer transition-all ${
                                isActive
                                  ? "border-primary/50 bg-primary/5 shadow-[0_0_12px_hsl(var(--primary)/0.1)]"
                                  : "border-border/40 hover:border-primary/30"
                              }`}
                            >
                              <div className="flex items-center gap-3">
                                <Checkbox checked={isActive} className="pointer-events-none" />
                                <div>
                                  <p className="text-sm font-medium">{m.name_ar || m.name}</p>
                                  <p className="text-xs text-muted-foreground">{m.description}</p>
                                </div>
                              </div>
                              <div className="text-left shrink-0">
                                <Badge className={isActive ? "bg-primary/20 text-primary border-primary/30" : "bg-muted text-muted-foreground"}>
                                  +{m.percentage_increase}%
                                </Badge>
                                {isActive && addedCost > 0 && (
                                  <p className="text-xs text-primary font-mono mt-1 text-center">+${addedCost.toFixed(2)}</p>
                                )}
                              </div>
                            </motion.div>
                          );
                        })}
                      </CardContent>
                    </Card>
                  )}

                  {/* Notes */}
                  <Card className="border-border/50 bg-card/80 overflow-hidden">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-base flex items-center gap-2">
                        <Receipt className="h-5 w-5 text-muted-foreground" />
                        ملاحظات (اختياري)
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <Textarea
                        placeholder="أضف ملاحظات خاصة بالطلب... (مثلاً: الرانك الحالي، معلومات الحساب)"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        className="bg-muted/20 border-border/40 resize-none"
                        rows={3}
                      />
                    </CardContent>
                  </Card>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Comparison Table */}
            {selectedGame && services.length > 1 && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <Card className="border-border/50 bg-card/80 overflow-hidden">
                  <CardHeader className="pb-3 cursor-pointer hover:bg-muted/10 transition-colors" onClick={() => setShowComparison(!showComparison)}>
                    <CardTitle className="text-base flex items-center gap-2">
                      <BarChart2 className="h-5 w-5 text-primary" />
                      مقارنة الأسعار
                      <Badge variant="outline" className="mr-auto text-xs">{services.length} خدمات</Badge>
                      <ChevronUp className={`h-4 w-4 text-muted-foreground transition-transform duration-200 ${showComparison ? "" : "rotate-180"}`} />
                    </CardTitle>
                  </CardHeader>
                  <AnimatePresence>
                    {showComparison && (
                      <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }}>
                        <CardContent className="pt-0">
                          <div className="rounded-lg border border-border/50 overflow-x-auto">
                            <Table>
                              <TableHeader>
                                <TableRow className="bg-muted/30">
                                  <TableHead className="text-right">الخدمة</TableHead>
                                  <TableHead className="text-center">السعر/وحدة</TableHead>
                                  <TableHead className="text-center">×{quantity}</TableHead>
                                  <TableHead className="text-center">العمولة</TableHead>
                                  <TableHead className="text-center">ربح المعزز</TableHead>
                                  <TableHead className="text-center">⏱</TableHead>
                                </TableRow>
                              </TableHeader>
                              <TableBody>
                                {comparisonData.map((row: any) => {
                                  const isCurrent = selectedService?.id === row.service.id;
                                  return (
                                    <TableRow
                                      key={row.service.id}
                                      className={`cursor-pointer transition-colors ${isCurrent ? "bg-primary/5" : "hover:bg-muted/20"}`}
                                      onClick={() => { setSelectedService(row.service); }}
                                    >
                                      <TableCell className="font-medium text-sm">
                                        <div className="flex items-center gap-2">
                                          {isCurrent && <div className="h-2 w-2 rounded-full bg-primary animate-pulse" />}
                                          {row.service.name}
                                        </div>
                                      </TableCell>
                                      <TableCell className="text-center font-mono text-sm">${+row.service.base_price}</TableCell>
                                      <TableCell className="text-center font-mono font-bold text-primary">${row?.finalPrice?.toFixed(2)}</TableCell>
                                      <TableCell className="text-center font-mono text-xs text-muted-foreground">${row?.commissionAmount?.toFixed(2)}</TableCell>
                                      <TableCell className="text-center font-mono text-xs">${row?.boosterProfit?.toFixed(2)}</TableCell>
                                      <TableCell className="text-center text-xs text-muted-foreground">~{row?.estHours}h</TableCell>
                                    </TableRow>
                                  );
                                })}
                              </TableBody>
                            </Table>
                          </div>
                        </CardContent>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </Card>
              </motion.div>
            )}
          </div>

          {/* Right Panel - Price Summary (2 cols) */}
          <div className="lg:col-span-2 lg:sticky lg:top-6 h-fit space-y-4">
            <AnimatePresence mode="wait">
              {!calc ? (
                <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <Card className="border-dashed border-2 border-primary/20 bg-primary/5 min-h-[420px]">
                    <CardContent className="flex flex-col items-center justify-center h-[420px] text-center gap-5">
                      <motion.div animate={{ y: [0, -10, 0] }} transition={{ repeat: Infinity, duration: 2.5, ease: "easeInOut" }}>
                        <div className="h-20 w-20 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center">
                          <Calculator size={40} className="text-primary/40" />
                        </div>
                      </motion.div>
                      <div>
                        <p className="text-foreground font-display font-bold text-lg">اختر اللعبة والخدمة</p>
                        <p className="text-muted-foreground text-sm mt-1">لحساب السعر النهائي مع كل التفاصيل</p>
                      </div>
                      <div className="flex gap-2">
                        {[1, 2, 3].map(i => (
                          <div key={i} className="h-2 w-8 rounded-full bg-muted/50" />
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              ) : (
                <motion.div key="result" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="space-y-4">
                  {/* Main Price */}
                  <Card className="border-primary/40 bg-gradient-to-br from-primary/10 via-card to-primary/5 overflow-hidden relative">
                    <div className="absolute top-0 right-0 w-40 h-40 rounded-full bg-primary/10 blur-[80px] pointer-events-none" />
                    <div className="absolute bottom-0 left-0 w-24 h-24 rounded-full bg-primary/5 blur-[40px] pointer-events-none" />
                    <CardHeader className="pb-2 relative z-10">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-sm text-muted-foreground">السعر النهائي</CardTitle>
                        <div className="flex items-center gap-2">
                          {gameImg && <img src={gameImg} alt="" className="h-7 w-7 object-contain opacity-60" />}
                          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={copyReceipt}>
                            <Copy className="h-3.5 w-3.5 text-muted-foreground" />
                          </Button>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4 relative z-10">
                      <motion.div
                        key={calc.finalPrice}
                        initial={{ scale: 1.15, opacity: 0.6 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ type: "spring", stiffness: 200, damping: 15 }}
                        className="text-5xl font-display font-black text-primary drop-shadow-[0_0_20px_hsl(var(--primary)/0.35)]"
                      >
                        ${calc.finalPrice.toFixed(2)}
                      </motion.div>

                      {calc.finalPrice === MIN_ORDER && (
                        <Badge className="bg-primary/20 text-primary border-primary/30 text-xs">⚠️ الحد الأدنى $5</Badge>
                      )}

                      {/* Receipt breakdown */}
                      <div className="space-y-2 text-sm bg-background/30 rounded-xl p-3 border border-border/20">
                        <div className="flex justify-between text-muted-foreground">
                          <span>{selectedGameName} — {selectedService.name}</span>
                        </div>
                        <Separator className="bg-border/20" />
                        <div className="flex justify-between text-muted-foreground">
                          <span>{quantity} {selectedService.unit_label} × ${+selectedService.base_price} × {+selectedService.difficulty_multiplier}</span>
                          <span className="font-mono">${calc.base.toFixed(2)}</span>
                        </div>
                        {calc.activeModifiers.map((m: any) => (
                          <div key={m.id} className="flex justify-between text-primary/80">
                            <span className="flex items-center gap-1 text-xs"><ChevronUp size={10} />{m.name} (+{m.percentage_increase}%)</span>
                            <span className="font-mono text-xs">+${(calc.base * m.percentage_increase / 100).toFixed(2)}</span>
                          </div>
                        ))}
                        {calc.modPct > 0 && (
                          <>
                            <Separator className="bg-border/20" />
                            <div className="flex justify-between font-medium text-primary">
                              <span>الإضافات (+{calc.modPct}%)</span>
                              <span className="font-mono">+${calc.modAmount.toFixed(2)}</span>
                            </div>
                          </>
                        )}
                        <Separator className="bg-primary/20" />
                        <div className="flex justify-between font-bold text-foreground text-base">
                          <span>الإجمالي</span>
                          <span className="font-mono text-primary">${calc.finalPrice.toFixed(2)}</span>
                        </div>
                      </div>

                      {/* Modifier progress */}
                      {calc.modPct > 0 && (
                        <div className="space-y-1.5">
                          <div className="flex justify-between text-xs text-muted-foreground">
                            <span>نسبة الزيادة</span>
                            <span className="text-primary font-medium">+{calc.modPct}%</span>
                          </div>
                          <div className="h-2.5 bg-muted/40 rounded-full overflow-hidden">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${Math.min(calc.modPct, 100)}%` }}
                              transition={{ duration: 0.6, ease: "easeOut" }}
                              className="h-full bg-gradient-to-r from-primary to-primary/50 rounded-full"
                            />
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  {/* Details */}
                  <Card className="border-border/50 bg-card/80">
                    <CardContent className="p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center"><DollarSign size={15} className="text-primary" /></div>
                          <span className="text-sm">عمولة ({calc.commRate}%)</span>
                        </div>
                        <span className="font-mono text-primary font-bold text-sm">${calc.commissionAmount.toFixed(2)}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="h-8 w-8 rounded-lg bg-green-500/10 flex items-center justify-center"><TrendingUp size={15} className="text-green-500" /></div>
                          <span className="text-sm">ربح المعزز</span>
                        </div>
                        <span className="font-mono text-green-500 font-bold text-sm">${calc.boosterProfit.toFixed(2)}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center"><Clock size={15} className="text-primary" /></div>
                          <span className="text-sm">الوقت المتوقع</span>
                        </div>
                        <span className="font-mono text-primary font-bold text-sm">~{calc.estHours} ساعة</span>
                      </div>
                      {calc.perUnit > 0 && quantity > 1 && (
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div className="h-8 w-8 rounded-lg bg-muted/50 flex items-center justify-center"><Target size={15} className="text-muted-foreground" /></div>
                            <span className="text-sm">سعر الوحدة</span>
                          </div>
                          <span className="font-mono text-foreground font-bold text-sm">${calc.perUnit.toFixed(2)}</span>
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  {/* CTA */}
                  <Button className="w-full text-lg py-7 font-bold glow-primary gradient-gaming group" size="lg">
                    <span className="group-hover:scale-105 transition-transform inline-flex items-center gap-2">
                      🚀 إنشاء الطلب بـ ${calc.finalPrice.toFixed(2)}
                    </span>
                  </Button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default PriceCalculator;
