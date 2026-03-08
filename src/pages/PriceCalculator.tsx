import { useEffect, useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getGameImage } from "@/lib/gameImages";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Slider } from "@/components/ui/slider";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { motion, AnimatePresence } from "framer-motion";
import { useCurrency } from "@/hooks/useCurrency";
import {
  Calculator, Zap, TrendingUp, Clock, DollarSign, ChevronUp, ChevronDown,
  Gamepad2, BarChart2, Sparkles, Check, Target, Shield, Star, Copy, Receipt,
  Tag, Loader2, X, TicketPercent
} from "lucide-react";
import { toast } from "sonner";

/* ─── Smart quantity config per service type ─── */
const getQuantityConfig = (service: any) => {
  if (!service) return { min: 1, max: 50, step: 1, presets: [1, 5, 10, 20, 50] };

  const unitLabel = (service.unit_label || "").toLowerCase();
  const serviceType = (service.service_type || "").toLowerCase();
  const name = (service.name || "").toLowerCase();

  // Trophy / كأس systems (Brawl Stars, etc.)
  if (unitLabel.includes("كأس") || unitLabel.includes("trophy") || unitLabel.includes("trophies") || name.includes("كأس") || name.includes("trophy")) {
    return { min: 100, max: 100000, step: 100, presets: [500, 1000, 2000, 5000, 10000, 20000, 50000, 100000] };
  }
  // Stars / نجوم
  if (unitLabel.includes("نجم") || unitLabel.includes("star") || name.includes("نجم") || name.includes("star")) {
    return { min: 1, max: 500, step: 1, presets: [5, 10, 25, 50, 100, 200, 500] };
  }
  // Rank / رانك / tier
  if (unitLabel.includes("rank") || unitLabel.includes("رانك") || unitLabel.includes("tier") || serviceType === "rank_boost") {
    return { min: 1, max: 30, step: 1, presets: [1, 2, 3, 5, 10, 15, 20, 30] };
  }
  // Wins / انتصارات
  if (unitLabel.includes("win") || unitLabel.includes("انتصار") || unitLabel.includes("فوز")) {
    return { min: 1, max: 200, step: 1, presets: [3, 5, 10, 20, 50, 100, 200] };
  }
  // Prestige / برستيج
  if (unitLabel.includes("prestige") || unitLabel.includes("برستيج") || name.includes("prestige") || name.includes("برستيج")) {
    return { min: 1, max: 100, step: 1, presets: [1, 2, 3, 5, 10, 20, 50, 100] };
  }
  // Levels / مستوى
  if (unitLabel.includes("level") || unitLabel.includes("مستوى") || unitLabel.includes("لفل")) {
    return { min: 1, max: 500, step: 1, presets: [5, 10, 25, 50, 100, 200, 500] };
  }
  // Points / نقاط
  if (unitLabel.includes("point") || unitLabel.includes("نقط") || unitLabel.includes("نقاط")) {
    return { min: 10, max: 50000, step: 10, presets: [100, 500, 1000, 2500, 5000, 10000, 50000] };
  }
  // Matches / مباريات
  if (unitLabel.includes("match") || unitLabel.includes("مبار")) {
    return { min: 1, max: 100, step: 1, presets: [3, 5, 10, 15, 20, 30, 50, 100] };
  }
  // Generic fallback
  return { min: 1, max: 100, step: 1, presets: [1, 2, 3, 5, 10, 20, 50, 100] };
};

const formatNumber = (n: number) => n >= 1000 ? `${(n / 1000).toFixed(n % 1000 === 0 ? 0 : 1)}K` : n.toString();

const PriceCalculator = () => {
  const { format, formatBoth } = useCurrency();
  const [games, setGames] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [modifiers, setModifiers] = useState<any[]>([]);
  const [discountTiers, setDiscountTiers] = useState<any[]>([]);
  const [selectedGame, setSelectedGame] = useState("");
  const [selectedService, setSelectedService] = useState<any>(null);
  const [selectedModifiers, setSelectedModifiers] = useState<string[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [quantityInput, setQuantityInput] = useState("1");
  const [notes, setNotes] = useState("");
  const [showComparison, setShowComparison] = useState(false);
  const [couponCode, setCouponCode] = useState("");
  const [couponLoading, setCouponLoading] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState<any>(null);
  const [couponError, setCouponError] = useState("");

  const MIN_ORDER = 5;
  const currentStep = !selectedGame ? 1 : !selectedService ? 2 : 3;

  useEffect(() => {
    const load = async () => {
      const [{ data: g }, { data: m }, { data: dt }] = await Promise.all([
        supabase.from("games").select("id, name").eq("is_active", true).order("name"),
        supabase.from("dynamic_modifiers").select("*").eq("is_active", true).order("sort_order"),
        supabase.from("discount_tiers").select("*").eq("is_active", true).order("sort_order"),
      ]);
      setGames(g || []);
      setModifiers(m || []);
      setDiscountTiers(dt || []);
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
    setQuantityInput("1");
    setNotes("");
    setAppliedCoupon(null);
    setCouponCode("");
    setCouponError("");
  }, [selectedGame]);

  const qConfig = useMemo(() => getQuantityConfig(selectedService), [selectedService]);

  const setQty = (val: number) => {
    const clamped = Math.max(qConfig.min, Math.min(qConfig.max, val));
    setQuantity(clamped);
    setQuantityInput(clamped.toString());
  };

  const handleQuantityInputChange = (val: string) => {
    setQuantityInput(val);
    const num = parseInt(val, 10);
    if (!isNaN(num) && num >= qConfig.min && num <= qConfig.max) {
      setQuantity(num);
    }
  };

  const handleQuantityInputBlur = () => {
    const num = parseInt(quantityInput, 10);
    if (isNaN(num) || num < qConfig.min) {
      setQty(qConfig.min);
    } else if (num > qConfig.max) {
      setQty(qConfig.max);
    } else {
      setQty(num);
    }
  };

  const toggleModifier = (id: string) => {
    setSelectedModifiers((prev) => prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id]);
  };

  const getDiscountForQty = (qty: number) => {
    if (!discountTiers.length) return { name: "", discount_percentage: 0 };
    const sorted = [...discountTiers].sort((a, b) => +b.min_quantity - +a.min_quantity);
    const tier = sorted.find((t: any) => qty >= +t.min_quantity && (t.max_quantity === null || qty <= +t.max_quantity));
    return tier ? { name: tier.name, discount_percentage: +tier.discount_percentage } : { name: "", discount_percentage: 0 };
  };

  const validateCoupon = async () => {
    const code = couponCode.trim().toUpperCase();
    if (!code) { setCouponError("أدخل كود الكوبون"); return; }
    setCouponLoading(true);
    setCouponError("");
    try {
      const { data, error } = await supabase
        .from("discount_coupons")
        .select("*")
        .eq("code", code)
        .eq("is_active", true)
        .single();
      if (error || !data) { setCouponError("كوبون غير صالح"); setCouponLoading(false); return; }
      if (data.expires_at && new Date(data.expires_at) < new Date()) { setCouponError("الكوبون منتهي الصلاحية"); setCouponLoading(false); return; }
      if (data.max_uses && data.used_count >= data.max_uses) { setCouponError("الكوبون استُنفد بالكامل"); setCouponLoading(false); return; }
      setAppliedCoupon(data);
      setCouponError("");
      toast.success("تم تطبيق الكوبون بنجاح!");
    } catch { setCouponError("حدث خطأ"); }
    setCouponLoading(false);
  };

  const removeCoupon = () => {
    setAppliedCoupon(null);
    setCouponCode("");
    setCouponError("");
  };

  const getCouponDiscount = (amountAfterQtyDiscount: number) => {
    if (!appliedCoupon) return 0;
    if (appliedCoupon.min_order_amount && amountAfterQtyDiscount < +appliedCoupon.min_order_amount) return 0;
    let disc = 0;
    if (appliedCoupon.discount_type === "percentage") {
      disc = amountAfterQtyDiscount * (+appliedCoupon.discount_value / 100);
    } else {
      disc = +appliedCoupon.discount_value;
    }
    if (appliedCoupon.max_discount_amount && disc > +appliedCoupon.max_discount_amount) {
      disc = +appliedCoupon.max_discount_amount;
    }
    return Math.min(disc, amountAfterQtyDiscount);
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
    const subtotal = base + modAmount;
    const discount = getDiscountForQty(q);
    const discountAmount = subtotal * (discount.discount_percentage / 100);
    const afterQtyDiscount = subtotal - discountAmount;
    const couponDiscount = getCouponDiscount(afterQtyDiscount);
    const rawFinal = afterQtyDiscount - couponDiscount;
    const finalPrice = Math.max(rawFinal, MIN_ORDER);
    const commRate = +service.commission_rate / 100;
    const commissionAmount = finalPrice * commRate;
    const boosterProfit = finalPrice - commissionAmount;
    const estHours = Math.ceil(q * +service.difficulty_multiplier * (selMods.length > 0 ? 0.8 : 1) * 6);
    const perUnit = q > 0 ? finalPrice / q : 0;

    return { base, modAmount, modPct: totalModPct, subtotal, discountName: discount.name, discountPct: discount.discount_percentage, discountAmount, couponDiscount, finalPrice, commissionAmount, boosterProfit, commRate: +service.commission_rate, estHours, activeModifiers, perUnit };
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

  const stepLabels = ["اللعبة", "الخدمة", "التفاصيل", "الملخص"];

  const copyReceipt = () => {
    if (!calc || !selectedService) return;
    const couponLine = appliedCoupon && calc.couponDiscount > 0 ? `\n🎟 كوبون: ${appliedCoupon.code} (-$${calc.couponDiscount.toFixed(2)})` : "";
    const text = `🎮 ${selectedGameName}\n⚡ ${selectedService.name}\n📊 الكمية: ${formatNumber(quantity)} ${selectedService.unit_label}\n💰 السعر: ${formatBoth(calc.finalPrice)}${couponLine}\n⏱ الوقت: ~${calc.estHours} ساعة${notes ? `\n📝 ملاحظات: ${notes}` : ""}`;
    navigator.clipboard.writeText(text);
    toast.success("تم نسخ الملخص");
  };

  // Slider uses logarithmic scale for large ranges
  const isLargeRange = qConfig.max > 1000;
  const sliderToQuantity = (val: number) => {
    if (!isLargeRange) return val;
    const ratio = val / 100;
    return Math.round((Math.pow(ratio, 2) * (qConfig.max - qConfig.min) + qConfig.min) / qConfig.step) * qConfig.step;
  };
  const quantityToSlider = (qty: number) => {
    if (!isLargeRange) return qty;
    const ratio = (qty - qConfig.min) / (qConfig.max - qConfig.min);
    return Math.round(Math.sqrt(ratio) * 100);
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
          {calc && (
            <motion.div
              key={calc.finalPrice}
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="hidden md:flex items-center gap-2 px-5 py-3 rounded-2xl bg-primary/10 border border-primary/30"
            >
              <DollarSign className="h-5 w-5 text-primary" />
              <span className="font-display text-2xl font-black text-primary">{format(calc.finalPrice)}</span>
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
          {/* Left Panel */}
          <div className="lg:col-span-3 space-y-5">
            {/* Step 1: Game Selection */}
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
              <Card className={`border-border/50 bg-card/80 overflow-hidden transition-all ${currentStep === 1 ? "ring-2 ring-primary/30" : ""}`}>
                <CardHeader className="pb-3 bg-gradient-to-l from-primary/5 to-transparent">
                  <CardTitle className="text-base flex items-center gap-2">
                    <div className="h-6 w-6 rounded-full bg-primary/20 flex items-center justify-center text-xs font-bold text-primary">1</div>
                    <Gamepad2 className="h-5 w-5 text-primary" />
                    اختر اللعبة
                    {selectedGame && <span className="mr-auto text-xs text-primary border border-primary/30 rounded-full px-2 py-0.5">{selectedGameName}</span>}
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
                        const svcConfig = getQuantityConfig(s);
                        return (
                          <motion.button
                            key={s.id}
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: i * 0.05 }}
                            whileHover={{ x: -4 }}
                            onClick={() => {
                              setSelectedService(s);
                              setSelectedModifiers([]);
                              const cfg = getQuantityConfig(s);
                              setQuantity(cfg.min);
                              setQuantityInput(cfg.min.toString());
                              setNotes("");
                            }}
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
                                  <span className="text-xs text-muted-foreground">
                                    لكل {s.unit_label} • {formatNumber(svcConfig.min)} - {formatNumber(svcConfig.max)}
                                  </span>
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
                                    <span>تنفيذ سريع</span>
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
                        <span className="mr-auto text-xs text-muted-foreground">
                          {selectedService.unit_label} ({formatNumber(qConfig.min)} - {formatNumber(qConfig.max)})
                        </span>
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-6">
                      {/* Quantity display + direct input */}
                      <div className="flex items-center justify-center gap-4">
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-12 w-12 rounded-xl border-2 border-primary/30 hover:bg-primary/10"
                          onClick={() => setQty(quantity - qConfig.step)}
                        >
                          <ChevronDown className="h-5 w-5" />
                        </Button>
                        <div className="text-center min-w-[160px]">
                          <Input
                            type="text"
                            inputMode="numeric"
                            value={quantityInput}
                            onChange={(e) => handleQuantityInputChange(e.target.value)}
                            onBlur={handleQuantityInputBlur}
                            onKeyDown={(e) => e.key === "Enter" && handleQuantityInputBlur()}
                            className="text-center font-display text-4xl md:text-5xl font-black text-primary bg-transparent border-none shadow-none h-auto p-0 focus-visible:ring-0 drop-shadow-[0_0_10px_hsl(var(--primary)/0.3)]"
                          />
                          <p className="text-muted-foreground text-sm mt-1">{selectedService.unit_label}</p>
                        </div>
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-12 w-12 rounded-xl border-2 border-primary/30 hover:bg-primary/10"
                          onClick={() => setQty(quantity + qConfig.step)}
                        >
                          <ChevronUp className="h-5 w-5" />
                        </Button>
                      </div>

                      {/* Slider */}
                      <div className="px-3 space-y-3">
                        <Slider
                          value={[isLargeRange ? quantityToSlider(quantity) : quantity]}
                          onValueChange={([val]) => setQty(isLargeRange ? sliderToQuantity(val) : val)}
                          min={isLargeRange ? 0 : qConfig.min}
                          max={isLargeRange ? 100 : qConfig.max}
                          step={isLargeRange ? 1 : qConfig.step}
                          className="w-full"
                        />
                        <div className="flex justify-between text-xs text-muted-foreground">
                          <div>
                            <span className="block">{formatNumber(qConfig.min)} {selectedService.unit_label}</span>
                            <span className="text-primary font-mono">
                              ${(+selectedService.base_price * qConfig.min * +selectedService.difficulty_multiplier).toFixed(2)}
                            </span>
                          </div>
                          <div className="text-center">
                            <span className="block">{formatNumber(Math.round((qConfig.max + qConfig.min) / 2 / qConfig.step) * qConfig.step)}</span>
                          </div>
                          <div className="text-left">
                            <span className="block">{formatNumber(qConfig.max)}</span>
                            <span className="text-primary font-mono">
                              ${formatNumber(Math.round(+selectedService.base_price * qConfig.max * +selectedService.difficulty_multiplier))}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Quick presets */}
                      <div className="flex flex-wrap gap-2 justify-center">
                        {qConfig.presets.map((v) => (
                          <Button
                            key={v}
                            variant={quantity === v ? "default" : "outline"}
                            size="sm"
                            onClick={() => setQty(v)}
                            className={`min-w-[56px] transition-all ${quantity === v ? "shadow-[0_0_10px_hsl(var(--primary)/0.3)]" : "border-border/50 hover:border-primary/40"}`}
                          >
                            {formatNumber(v)}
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
                            <span className="font-mono font-bold text-foreground">${calc.perUnit.toFixed(4)}</span>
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

                  {/* Discount Tiers */}
                  {discountTiers.length > 0 && (
                    <Card className="border-border/50 bg-card/80 overflow-hidden">
                      <CardHeader className="pb-3 bg-gradient-to-l from-green-500/5 to-transparent">
                        <CardTitle className="text-base flex items-center gap-2">
                          <span className="text-lg">🏷</span>
                          خصومات الكمية
                          {calc?.discountPct > 0 && (
                            <Badge variant="secondary" className="mr-auto bg-green-500/20 text-green-500 border-green-500/30">
                              -{calc.discountPct}% مفعّل
                            </Badge>
                          )}
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
                          {discountTiers.map((tier) => {
                            const isActive = calc && quantity >= +tier.min_quantity && (tier.max_quantity === null || quantity <= +tier.max_quantity);
                            return (
                              <div
                                key={tier.id}
                                className={`text-center p-3 rounded-xl border-2 transition-all ${
                                  isActive
                                    ? "border-green-500/50 bg-green-500/10 shadow-[0_0_15px_rgba(34,197,94,0.15)]"
                                    : "border-border/40 bg-muted/10"
                                }`}
                              >
                                <div className={`text-lg font-black ${isActive ? "text-green-500" : "text-muted-foreground"}`}>
                                  {+tier.discount_percentage > 0 ? `-${tier.discount_percentage}%` : "—"}
                                </div>
                                <div className="text-xs text-muted-foreground mt-1">
                                  {formatNumber(+tier.min_quantity)}{tier.max_quantity ? `-${formatNumber(+tier.max_quantity)}` : "+"} وحدة
                                </div>
                                {isActive && <div className="text-[10px] text-green-500 font-medium mt-0.5">✓ مفعّل</div>}
                              </div>
                            );
                          })}
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {modifiers.length > 0 && (
                    <Card className="border-border/50 bg-card/80 overflow-hidden">
                      <CardHeader className="pb-3 bg-gradient-to-l from-accent/5 to-transparent">
                        <CardTitle className="text-base flex items-center gap-2">
                          <Zap className="h-5 w-5 text-primary" />
                          إضافات ومعدّلات
                          {selectedModifiers.length > 0 && (
                            <span className="mr-auto text-xs text-primary border border-primary/30 rounded-full px-2 py-0.5">{selectedModifiers.length} مفعّلة</span>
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
                                  {m.description && <p className="text-xs text-muted-foreground">{m.description}</p>}
                                </div>
                              </div>
                              <div className="text-left shrink-0">
                                <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${isActive ? "bg-primary/20 text-primary" : "bg-muted text-muted-foreground"}`}>
                                  +{m.percentage_increase}%
                                </span>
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

                  {/* Coupon Code */}
                  <Card className="border-border/50 bg-card/80 overflow-hidden">
                    <CardHeader className="pb-3 bg-gradient-to-l from-accent/5 to-transparent">
                      <CardTitle className="text-base flex items-center gap-2">
                        <TicketPercent className="h-5 w-5 text-primary" />
                        كوبون خصم
                        {appliedCoupon && (
                          <Badge variant="outline" className="mr-auto border-green-500/50 text-green-500 text-xs">
                            ✓ مطبّق
                          </Badge>
                        )}
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      {appliedCoupon ? (
                        <div className="flex items-center justify-between p-3 rounded-xl border-2 border-green-500/30 bg-green-500/5">
                          <div className="flex items-center gap-3">
                            <div className="h-10 w-10 rounded-lg bg-green-500/10 flex items-center justify-center">
                              <Tag className="h-5 w-5 text-green-500" />
                            </div>
                            <div>
                              <p className="font-bold text-sm text-green-500">{appliedCoupon.code}</p>
                              <p className="text-xs text-muted-foreground">
                                {appliedCoupon.discount_type === "percentage"
                                  ? `خصم ${appliedCoupon.discount_value}%`
                                  : `خصم $${appliedCoupon.discount_value}`}
                                {appliedCoupon.max_discount_amount ? ` (حد أقصى $${appliedCoupon.max_discount_amount})` : ""}
                              </p>
                            </div>
                          </div>
                          <Button variant="ghost" size="icon" onClick={removeCoupon} className="h-8 w-8 text-muted-foreground hover:text-destructive">
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <div className="flex gap-2">
                            <Input
                              placeholder="أدخل كود الكوبون"
                              value={couponCode}
                              onChange={(e) => { setCouponCode(e.target.value.toUpperCase()); setCouponError(""); }}
                              onKeyDown={(e) => e.key === "Enter" && validateCoupon()}
                              className="bg-muted/20 border-border/40 font-mono tracking-wider uppercase"
                              maxLength={30}
                            />
                            <Button onClick={validateCoupon} disabled={couponLoading || !couponCode.trim()} className="shrink-0">
                              {couponLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : "تطبيق"}
                            </Button>
                          </div>
                          {couponError && (
                            <p className="text-xs text-destructive">{couponError}</p>
                          )}
                        </div>
                      )}
                    </CardContent>
                  </Card>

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
                      <span className="mr-auto text-xs text-muted-foreground">{services.length} خدمات</span>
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
                                  <TableHead className="text-center">×{formatNumber(quantity)}</TableHead>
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
                                      onClick={() => {
                                        setSelectedService(row.service);
                                        const cfg = getQuantityConfig(row.service);
                                        if (quantity < cfg.min) setQty(cfg.min);
                                        else if (quantity > cfg.max) setQty(cfg.max);
                                      }}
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

          {/* Right Panel - Price Summary */}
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
                    </CardContent>
                  </Card>
                </motion.div>
              ) : (
                <motion.div key="result" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="space-y-4">
                  {/* Main Price */}
                  <Card className="border-primary/40 bg-gradient-to-br from-primary/10 via-card to-primary/5 overflow-hidden relative">
                    <div className="absolute top-0 right-0 w-40 h-40 rounded-full bg-primary/10 blur-[80px] pointer-events-none" />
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
                        <span className="inline-flex items-center rounded-full bg-primary/20 text-primary border border-primary/30 text-xs px-2.5 py-0.5">⚠️ الحد الأدنى $5</span>
                      )}

                      {/* Receipt breakdown */}
                      <div className="space-y-2 text-sm bg-background/30 rounded-xl p-3 border border-border/20">
                        <div className="flex justify-between text-muted-foreground">
                          <span>{selectedGameName} — {selectedService.name}</span>
                        </div>
                        <Separator className="bg-border/20" />
                        <div className="flex justify-between text-muted-foreground">
                          <span>{formatNumber(quantity)} {selectedService.unit_label} × ${+selectedService.base_price} × {+selectedService.difficulty_multiplier}</span>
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
                        {calc.discountPct > 0 && (
                          <>
                            <Separator className="bg-border/20" />
                            <div className="flex justify-between font-medium text-green-500">
                              <span>🏷 {calc.discountName} (-{calc.discountPct}%)</span>
                              <span className="font-mono">-${calc.discountAmount.toFixed(2)}</span>
                            </div>
                          </>
                        )}
                        {calc.couponDiscount > 0 && appliedCoupon && (
                          <>
                            <Separator className="bg-border/20" />
                            <div className="flex justify-between font-medium text-green-500">
                              <span>🎟 كوبون {appliedCoupon.code} ({appliedCoupon.discount_type === "percentage" ? `-${appliedCoupon.discount_value}%` : `-$${appliedCoupon.discount_value}`})</span>
                              <span className="font-mono">-${calc.couponDiscount.toFixed(2)}</span>
                            </div>
                          </>
                        )}
                        <Separator className="bg-primary/20" />
                        <div className="flex justify-between font-bold text-foreground text-base">
                          <span>الإجمالي</span>
                          <span className="font-mono text-primary">${calc.finalPrice.toFixed(2)}</span>
                        </div>
                        {(calc.discountAmount > 0 || calc.couponDiscount > 0) && (
                          <div className="text-center text-xs text-green-500 font-medium">
                            💰 وفّرت ${(calc.discountAmount + calc.couponDiscount).toFixed(2)}!
                          </div>
                        )}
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
                          <span className="font-mono text-foreground font-bold text-sm">${calc.perUnit.toFixed(4)}</span>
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
