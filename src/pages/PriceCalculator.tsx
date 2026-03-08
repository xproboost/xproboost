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
import { motion, AnimatePresence } from "framer-motion";
import { Calculator, Zap, TrendingUp, Clock, DollarSign, ChevronUp, Gamepad2, BarChart2, Sparkles } from "lucide-react";

const PriceCalculator = () => {
  const [games, setGames] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [modifiers, setModifiers] = useState<any[]>([]);
  const [selectedGame, setSelectedGame] = useState("");
  const [selectedService, setSelectedService] = useState<any>(null);
  const [selectedModifiers, setSelectedModifiers] = useState<string[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [showComparison, setShowComparison] = useState(false);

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

    return { base, modAmount, modPct: totalModPct, finalPrice, commissionAmount, boosterProfit, commRate: +service.commission_rate, estHours, activeModifiers };
  };

  const calc = computePrice();

  // Comparison data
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

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 border border-primary/20">
            <Calculator className="h-7 w-7 text-primary" />
          </div>
          <div>
            <h1 className="font-display text-3xl font-bold">حاسبة الأسعار الذكية</h1>
            <p className="text-muted-foreground text-sm">احسب السعر النهائي مع الإضافات الديناميكية</p>
          </div>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          {/* Selector Panel - 3 cols */}
          <div className="lg:col-span-3 space-y-5">
            {/* Game Selection */}
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
              <Card className="border-border/50 bg-card/80 overflow-hidden">
                <CardHeader className="pb-3 bg-gradient-to-l from-primary/5 to-transparent">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Gamepad2 className="h-5 w-5 text-primary" />
                    اختر اللعبة
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {games.map((g) => {
                      const img = getGameImage(g.name);
                      const isSelected = selectedGame === g.id;
                      return (
                        <motion.button
                          key={g.id}
                          whileHover={{ scale: 1.03 }}
                          whileTap={{ scale: 0.97 }}
                          onClick={() => setSelectedGame(g.id)}
                          className={`relative flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all duration-200 ${
                            isSelected
                              ? "border-primary bg-primary/10 shadow-[0_0_20px_hsl(var(--primary)/0.2)]"
                              : "border-border/50 bg-muted/20 hover:border-primary/40 hover:bg-muted/40"
                          }`}
                        >
                          {img ? (
                            <img src={img} alt={g.name} className={`h-12 w-12 object-contain transition-transform duration-200 ${isSelected ? "scale-110 drop-shadow-[0_0_10px_hsl(var(--primary)/0.4)]" : ""}`} />
                          ) : (
                            <Gamepad2 className={`h-10 w-10 ${isSelected ? "text-primary" : "text-muted-foreground"}`} />
                          )}
                          <span className={`text-xs font-medium text-center leading-tight ${isSelected ? "text-primary" : "text-foreground"}`}>{g.name}</span>
                          {isSelected && (
                            <motion.div layoutId="game-indicator" className="absolute -top-1 -right-1 h-3 w-3 rounded-full bg-primary shadow-[0_0_8px_hsl(var(--primary)/0.6)]" />
                          )}
                        </motion.button>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            </motion.div>

            {/* Service Selection */}
            <AnimatePresence mode="wait">
              {selectedGame && (
                <motion.div key="services" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
                  <Card className="border-border/50 bg-card/80 overflow-hidden">
                    <CardHeader className="pb-3 bg-gradient-to-l from-primary/5 to-transparent">
                      <CardTitle className="text-base flex items-center gap-2">
                        <Zap className="h-5 w-5 text-primary" />
                        اختر الخدمة
                        {gameImg && <img src={gameImg} alt="" className="h-5 w-5 object-contain mr-auto opacity-60" />}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      {services.length === 0 ? (
                        <p className="text-muted-foreground text-sm py-4 text-center">لا توجد خدمات متاحة لهذه اللعبة</p>
                      ) : services.map((s) => {
                        const isSelected = selectedService?.id === s.id;
                        return (
                          <motion.button
                            key={s.id}
                            whileHover={{ x: -4 }}
                            onClick={() => { setSelectedService(s); setSelectedModifiers([]); setQuantity(1); }}
                            className={`w-full p-4 rounded-xl border-2 text-right transition-all ${
                              isSelected
                                ? "border-primary bg-primary/10 shadow-[0_0_15px_hsl(var(--primary)/0.15)]"
                                : "border-border/50 bg-muted/10 hover:border-primary/30"
                            }`}
                          >
                            <div className="flex justify-between items-center">
                              <div className="flex items-center gap-2">
                                <div className={`h-2 w-2 rounded-full ${isSelected ? "bg-primary animate-pulse" : "bg-muted-foreground/30"}`} />
                                <span className="font-medium text-sm">{s.name}</span>
                              </div>
                              <span className="font-mono font-bold text-primary text-lg">${+s.base_price}</span>
                            </div>
                            <div className="text-xs text-muted-foreground mt-1 mr-4 flex items-center gap-3">
                              <span>لكل {s.unit_label}</span>
                              <span>•</span>
                              <span>عمولة {s.commission_rate}%</span>
                              <span>•</span>
                              <span>صعوبة ×{+s.difficulty_multiplier}</span>
                            </div>
                          </motion.button>
                        );
                      })}
                    </CardContent>
                  </Card>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Quantity Slider */}
            <AnimatePresence mode="wait">
              {selectedService && (
                <motion.div key="quantity" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
                  <Card className="border-border/50 bg-card/80 overflow-hidden">
                    <CardHeader className="pb-3 bg-gradient-to-l from-primary/5 to-transparent">
                      <CardTitle className="text-base flex items-center gap-2">
                        <Sparkles className="h-5 w-5 text-primary" />
                        الكمية
                        <Badge variant="outline" className="mr-auto text-xs">{selectedService.unit_label}</Badge>
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-6">
                      {/* Big number display */}
                      <div className="text-center">
                        <motion.div
                          key={quantity}
                          initial={{ scale: 1.2, opacity: 0.5 }}
                          animate={{ scale: 1, opacity: 1 }}
                          className="font-display text-6xl font-black text-primary"
                        >
                          {quantity}
                        </motion.div>
                        <p className="text-muted-foreground text-sm mt-1">{selectedService.unit_label}</p>
                      </div>

                      {/* Slider */}
                      <div className="px-2">
                        <Slider
                          value={[quantity]}
                          onValueChange={([val]) => setQuantity(val)}
                          min={1}
                          max={maxQuantity}
                          step={1}
                          className="w-full"
                        />
                        <div className="flex justify-between text-xs text-muted-foreground mt-2">
                          <span>1</span>
                          <span>{Math.floor(maxQuantity / 2)}</span>
                          <span>{maxQuantity}</span>
                        </div>
                      </div>

                      {/* Quick select buttons */}
                      <div className="flex flex-wrap gap-2 justify-center">
                        {[1, 3, 5, 10, 15, 20].filter(v => v <= maxQuantity).map((v) => (
                          <Button
                            key={v}
                            variant={quantity === v ? "default" : "outline"}
                            size="sm"
                            onClick={() => setQuantity(v)}
                            className={`min-w-[48px] ${quantity === v ? "glow-primary" : "border-border/50"}`}
                          >
                            {v}
                          </Button>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Modifiers */}
            <AnimatePresence mode="wait">
              {selectedService && selectedService.is_dynamic && modifiers.length > 0 && (
                <motion.div key="modifiers" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
                  <Card className="border-border/50 bg-card/80 overflow-hidden">
                    <CardHeader className="pb-3 bg-gradient-to-l from-accent/10 to-transparent">
                      <CardTitle className="text-base flex items-center gap-2">
                        <ChevronUp className="h-5 w-5 text-accent-foreground" />
                        الإضافات (اختياري)
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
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
                                ? "border-primary/60 bg-primary/5 shadow-[0_0_12px_hsl(var(--primary)/0.1)]"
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
                            <div className="text-left">
                              <Badge className={isActive ? "bg-primary/20 text-primary border-primary/30" : "bg-muted text-muted-foreground"}>
                                +{m.percentage_increase}%
                              </Badge>
                              {isActive && addedCost > 0 && (
                                <p className="text-xs text-primary font-mono mt-1">+${addedCost.toFixed(2)}</p>
                              )}
                            </div>
                          </motion.div>
                        );
                      })}
                    </CardContent>
                  </Card>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Comparison Table */}
            {selectedGame && services.length > 1 && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <Card className="border-border/50 bg-card/80 overflow-hidden">
                  <CardHeader className="pb-3 cursor-pointer" onClick={() => setShowComparison(!showComparison)}>
                    <CardTitle className="text-base flex items-center gap-2">
                      <BarChart2 className="h-5 w-5 text-primary" />
                      مقارنة الأسعار بين الخدمات
                      <Badge variant="outline" className="mr-auto text-xs">{services.length} خدمات</Badge>
                      <ChevronUp className={`h-4 w-4 text-muted-foreground transition-transform ${showComparison ? "" : "rotate-180"}`} />
                    </CardTitle>
                  </CardHeader>
                  <AnimatePresence>
                    {showComparison && (
                      <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
                        <CardContent className="pt-0">
                          <div className="rounded-lg border border-border/50 overflow-hidden">
                            <Table>
                              <TableHeader>
                                <TableRow className="bg-muted/30">
                                  <TableHead className="text-right">الخدمة</TableHead>
                                  <TableHead className="text-center">السعر/وحدة</TableHead>
                                  <TableHead className="text-center">الكمية: {quantity}</TableHead>
                                  <TableHead className="text-center">العمولة</TableHead>
                                  <TableHead className="text-center">ربح المعزز</TableHead>
                                  <TableHead className="text-center">الوقت</TableHead>
                                </TableRow>
                              </TableHeader>
                              <TableBody>
                                {comparisonData.map((row: any) => {
                                  const isCurrent = selectedService?.id === row.service.id;
                                  return (
                                    <TableRow
                                      key={row.service.id}
                                      className={`cursor-pointer transition-colors ${isCurrent ? "bg-primary/5 border-primary/20" : "hover:bg-muted/20"}`}
                                      onClick={() => { setSelectedService(row.service); setQuantity(quantity); }}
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
                                      <TableCell className="text-center font-mono text-xs text-foreground">${row?.boosterProfit?.toFixed(2)}</TableCell>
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

          {/* Price Result Panel - 2 cols */}
          <div className="lg:col-span-2 lg:sticky lg:top-6 h-fit space-y-4">
            <AnimatePresence mode="wait">
              {!calc ? (
                <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <Card className="border-dashed border-2 border-primary/20 bg-primary/5 min-h-[400px]">
                    <CardContent className="flex flex-col items-center justify-center h-[400px] text-center gap-4">
                      <motion.div animate={{ y: [0, -8, 0] }} transition={{ repeat: Infinity, duration: 2 }}>
                        <Calculator size={56} className="text-primary/30" />
                      </motion.div>
                      <div>
                        <p className="text-foreground font-medium">اختر اللعبة والخدمة</p>
                        <p className="text-muted-foreground text-sm mt-1">لحساب السعر النهائي مع كل التفاصيل</p>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              ) : (
                <motion.div key="result" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="space-y-4">
                  {/* Main Price Card */}
                  <Card className="border-primary/40 bg-gradient-to-br from-primary/10 via-card to-primary/5 overflow-hidden relative">
                    {/* Glow effect */}
                    <div className="absolute top-0 right-0 w-32 h-32 rounded-full bg-primary/10 blur-[60px] pointer-events-none" />
                    <CardHeader className="pb-2 relative z-10">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-sm text-muted-foreground">السعر النهائي</CardTitle>
                        {gameImg && <img src={gameImg} alt="" className="h-8 w-8 object-contain opacity-60" />}
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4 relative z-10">
                      <motion.div
                        key={calc.finalPrice}
                        initial={{ scale: 1.1, opacity: 0.7 }}
                        animate={{ scale: 1, opacity: 1 }}
                        className="text-5xl font-display font-black text-primary drop-shadow-[0_0_15px_hsl(var(--primary)/0.3)]"
                      >
                        ${calc.finalPrice.toFixed(2)}
                      </motion.div>

                      {calc.finalPrice === MIN_ORDER && (
                        <Badge className="bg-primary/20 text-primary border-primary/30 text-xs">⚠️ الحد الأدنى $5</Badge>
                      )}

                      {/* Breakdown */}
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between text-muted-foreground">
                          <span>الأساسي ({quantity} × ${+selectedService.base_price} × {+selectedService.difficulty_multiplier})</span>
                          <span className="font-mono">${calc.base.toFixed(2)}</span>
                        </div>
                        {calc.activeModifiers.map((m: any) => (
                          <div key={m.id} className="flex justify-between text-primary/80">
                            <span className="flex items-center gap-1"><ChevronUp size={12} /> {m.name} (+{m.percentage_increase}%)</span>
                            <span className="font-mono">+${(calc.base * m.percentage_increase / 100).toFixed(2)}</span>
                          </div>
                        ))}
                        {calc.modPct > 0 && (
                          <div className="flex justify-between font-medium text-primary border-t border-primary/20 pt-2">
                            <span>إجمالي الإضافات (+{calc.modPct}%)</span>
                            <span className="font-mono">+${calc.modAmount.toFixed(2)}</span>
                          </div>
                        )}
                      </div>

                      {/* Modifier progress */}
                      {calc.modPct > 0 && (
                        <div className="space-y-1">
                          <div className="flex justify-between text-xs text-muted-foreground">
                            <span>نسبة الزيادة</span>
                            <span>+{calc.modPct}%</span>
                          </div>
                          <div className="h-2.5 bg-muted/50 rounded-full overflow-hidden">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${Math.min(calc.modPct, 100)}%` }}
                              transition={{ duration: 0.5 }}
                              className="h-full bg-gradient-to-r from-primary to-primary/60 rounded-full"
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
                          <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center">
                            <DollarSign size={16} className="text-primary" />
                          </div>
                          <span className="text-sm">عمولة المنصة ({calc.commRate}%)</span>
                        </div>
                        <span className="font-mono text-primary font-bold">${calc.commissionAmount.toFixed(2)}</span>
                      </div>
                      <Separator className="bg-border/30" />
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="h-8 w-8 rounded-lg bg-green-500/10 flex items-center justify-center">
                            <TrendingUp size={16} className="text-green-500" />
                          </div>
                          <span className="text-sm">أرباح المعزز</span>
                        </div>
                        <span className="font-mono text-green-500 font-bold">${calc.boosterProfit.toFixed(2)}</span>
                      </div>
                      <Separator className="bg-border/30" />
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center">
                            <Clock size={16} className="text-primary" />
                          </div>
                          <span className="text-sm">الوقت المتوقع</span>
                        </div>
                        <span className="font-mono text-primary font-bold">~{calc.estHours} ساعة</span>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Active Modifiers */}
                  {calc.activeModifiers.length > 0 && (
                    <Card className="border-primary/20 bg-primary/5">
                      <CardContent className="p-4">
                        <p className="text-xs text-primary font-medium mb-2">الإضافات المفعّلة:</p>
                        <div className="flex flex-wrap gap-2">
                          {calc.activeModifiers.map((m: any) => (
                            <Badge key={m.id} className="bg-primary/20 text-primary border-primary/30 text-xs">
                              <Zap size={10} className="ml-1" />
                              {m.name} +{m.percentage_increase}%
                            </Badge>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {/* CTA */}
                  <Button className="w-full text-lg py-7 font-bold glow-primary gradient-gaming" size="lg">
                    🚀 إنشاء الطلب بـ ${calc.finalPrice.toFixed(2)}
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
