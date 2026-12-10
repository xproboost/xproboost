import { createOrder, parseCoupon, ORDER_UNAVAILABLE } from "@/lib/orderApi";
import GameImage from "@/components/GameImage";
import { useEffect, useState, useMemo } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "@/hooks/use-toast";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowRight, ArrowLeft, Gamepad2, Package, ShoppingCart, Loader2,
  CheckCircle, Zap, Settings2, SlidersHorizontal, DollarSign, Hash,
  Info, Star, ChevronLeft, Ticket, Check, X
} from "lucide-react";
import { getGameImage } from "@/lib/gameImages";
import { getServiceMinQuantity, getServiceMaxQuantity, clampServiceQuantity } from "@/lib/servicePricing";
import xproLogo from "@/assets/xpro-logo.png";
import { cn } from "@/lib/utils";

const serviceTypeIcons: Record<string, string> = {
  rank_boost: "🏆",
  trophy_push: "🏅",
  farming: "🌾",
  coaching: "🎓",
  challenge: "⚔️",
  placement: "📊",
  event: "🎉",
};

const serviceTypeLabels: Record<string, string> = {
  rank_boost: "رفع رتبة",
  trophy_push: "دفع كؤوس",
  farming: "فارمنج",
  coaching: "تدريب",
  challenge: "تحديات",
  placement: "تصنيف",
  event: "أحداث",
};

const STEPS = [
  { label: "اللعبة", icon: Gamepad2 },
  { label: "الخدمة", icon: Zap },
  { label: "التفاصيل", icon: SlidersHorizontal },
  { label: "التأكيد", icon: ShoppingCart },
];

type GameRow = Database["public"]["Tables"]["games"]["Row"];
type ServiceRow = Database["public"]["Tables"]["services"]["Row"];
type ModifierRow = Database["public"]["Tables"]["dynamic_modifiers"]["Row"];
type CouponPreview = {
  code: string;
  discount_type: string;
  discount_value: number;
  discount_amount: number;
};
type CouponValidationResult = CouponPreview & {
  valid: boolean;
  reason?: string;
  min_order_amount?: number;
};

const ClientOrder = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState(0);
  const [games, setGames] = useState<GameRow[]>([]);
  const [services, setServices] = useState<ServiceRow[]>([]);
  const [modifiers, setModifiers] = useState<ModifierRow[]>([]);
  const [discountTiers, setDiscountTiers] = useState<Database["public"]["Tables"]["discount_tiers"]["Row"][]>([]);
  const [paymentMethods, setPaymentMethods] = useState<Database["public"]["Tables"]["payment_methods"]["Row"][]>([]);
  const [selectedPaymentMethodId, setSelectedPaymentMethodId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [ordering, setOrdering] = useState(false);
  const [orderRequestId, setOrderRequestId] = useState(() => crypto.randomUUID());

  // Selections
  const [selectedGame, setSelectedGame] = useState<string | null>(null);
  const [selectedService, setSelectedService] = useState<ServiceRow | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [selectedModifiers, setSelectedModifiers] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [couponData, setCouponData] = useState<CouponPreview | null>(null);
  const [couponError, setCouponError] = useState("");
  const [checkingCoupon, setCheckingCoupon] = useState(false);

  // Load games
  useEffect(() => {
    supabase.from("games").select("*").eq("is_active", true).order("name").then(({ data }) => {
      setGames(data || []);
      setLoading(false);
    });
  }, []);

  // Load services when game selected
  useEffect(() => {
    if (!selectedGame) { setServices([]); return; }
    supabase.from("services").select("*").eq("game_id", selectedGame).eq("is_active", true).order("sort_order").then(({ data }) => {
      setServices(data || []);
    });
  }, [selectedGame]);

  // Load modifiers once
  useEffect(() => {
    supabase.from("dynamic_modifiers").select("*").eq("is_active", true).order("sort_order").then(({ data }) => {
      setModifiers(data || []);
    });
  }, []);

  // Load quantity discount tiers once; the database uses the same ordering for checkout.
  useEffect(() => {
    supabase.from("discount_tiers")
      .select("*")
      .eq("is_active", true)
      .order("min_quantity", { ascending: false })
      .order("sort_order", { ascending: false })
      .order("created_at", { ascending: false })
      .then(({ data }) => setDiscountTiers(data || []));
  }, []);

  useEffect(() => {
    supabase.from("payment_methods")
      .select("*")
      .eq("is_active", true)
      .order("sort_order")
      .then(({ data, error }) => {
        if (error) {
          toast({ title: "تعذر تحميل وسائل الدفع", description: error.message, variant: "destructive" });
          setPaymentMethods([]);
          return;
        }
        setPaymentMethods(data || []);
      });
  }, []);

  // Coupon validation
  const applyCoupon = async () => {
    if (!couponCode.trim()) return;
    setCheckingCoupon(true);
    setCouponError("");
    setCouponData(null);
    const { data, error } = await supabase.rpc("validate_coupon", {
      _code: couponCode.toUpperCase().trim(),
      _base_amount: calculatedPrice.subtotalAfterQuantityDiscount,
    });

    const coupon = parseCoupon(data);
    if (error || !coupon?.valid) {
      const message = coupon?.reason === "min_order" ? "قيمة الطلب أقل من الحد الأدنى للكوبون" : "كود غير صالح أو منتهي أو مستنفد";
      setCouponError(message);
      setCheckingCoupon(false);
      return;
    }
    setCouponData(coupon);
    setCheckingCoupon(false);
  };

  const removeCoupon = () => {
    setCouponData(null);
    setCouponCode("");
    setCouponError("");
  };

  const updateQuantity = (nextQuantity: number) => {
    setQuantity(nextQuantity);
    if (couponData) {
      setCouponData(null);
      setCouponError("تغيّرت الكمية؛ أعد تطبيق الكوبون على السعر الجديد.");
    }
  };

  const updateModifier = (modifierId: string, checked: boolean) => {
    setSelectedModifiers((previous) =>
      checked ? [...previous, modifierId] : previous.filter((id) => id !== modifierId)
    );
    if (couponData) {
      setCouponData(null);
      setCouponError("تغيّرت الإضافات؛ أعد تطبيق الكوبون على السعر الجديد.");
    }
  };

  // Group services by type
  const groupedServices = useMemo(() => {
    const groups: Record<string, ServiceRow[]> = {};
    services.forEach(s => {
      const type = s.service_type || "other";
      if (!groups[type]) groups[type] = [];
      groups[type].push(s);
    });
    return groups;
  }, [services]);

  // Calculate the same price breakdown as the canonical database order function.
  const calculatedPrice = useMemo(() => {
    const empty = {
      base: 0, modifierTotal: 0, quantityDiscountPercentage: 0,
      quantityDiscountAmount: 0, subtotalAfterQuantityDiscount: 0,
      couponDiscount: 0, final: 0, commission: 0, boosterProfit: 0,
    };
    if (!selectedService) return empty;

    const roundMoney = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;
    let rawBase = Number(selectedService.base_price) || 0;
    if (selectedService.pricing_type === "perUnit" || selectedService.pricing_type === "range") {
      rawBase *= quantity;
    }
    const base = roundMoney(rawBase * (Number(selectedService.difficulty_multiplier) || 1));

    const modifierPercent = selectedModifiers.reduce((total, modifierId) => {
      const modifier = modifiers.find((item) => item.id === modifierId);
      return total + (Number(modifier?.percentage_increase) || 0);
    }, 0);
    const modifierTotal = roundMoney(base * (modifierPercent / 100));
    const subtotalBeforeQuantityDiscount = roundMoney(base + modifierTotal);

    const tier = discountTiers.find((item) =>
      quantity >= item.min_quantity && (item.max_quantity === null || quantity <= item.max_quantity)
    );
    const quantityDiscountPercentage = Number(tier?.discount_percentage) || 0;
    const quantityDiscountAmount = roundMoney(subtotalBeforeQuantityDiscount * (quantityDiscountPercentage / 100));
    const subtotalAfterQuantityDiscount = Math.max(roundMoney(subtotalBeforeQuantityDiscount - quantityDiscountAmount), 0);

    const couponDiscount = roundMoney(Math.min(
      Number(couponData?.discount_amount) || 0,
      Math.max(subtotalAfterQuantityDiscount - 5, 0)
    ));
    const final = Math.max(roundMoney(subtotalAfterQuantityDiscount - couponDiscount), 5);
    const commission = roundMoney(final * ((Number(selectedService.commission_rate) || 15) / 100));
    const boosterProfit = roundMoney(final - commission);

    return {
      base, modifierTotal, quantityDiscountPercentage, quantityDiscountAmount,
      subtotalAfterQuantityDiscount, couponDiscount, final, commission, boosterProfit,
    };
  }, [selectedService, quantity, selectedModifiers, modifiers, discountTiers, couponData]);

  const handleOrder = async () => {
    if (!user || !selectedService || !selectedGame) return;
    if (!selectedPaymentMethodId || !paymentMethods.some((method) => method.id === selectedPaymentMethodId)) {
      toast({ title: "اختر وسيلة دفع", description: "لا يمكن إنشاء الطلب دون وسيلة دفع مفعلة.", variant: "destructive" });
      return;
    }
    setOrdering(true);
    try {
      const { data, error } = await createOrder({
        _service_id: selectedService.id,
        _quantity: quantity,
        _selected_modifiers: selectedModifiers,
        _coupon_code: couponData?.code || null,
        _payment_method_id: selectedPaymentMethodId,
        _notes: notes || null,
        _guest_name: user.user_metadata?.display_name || user.email?.split("@")[0] || null,
        _guest_contact: null,
        _request_id: orderRequestId,
      });
      if (error) throw error;
      const result = data as { order_id?: string; final_price?: number };
      if (!result?.order_id) throw new Error("تعذر تأكيد إنشاء الطلب");
      setOrderRequestId(crypto.randomUUID());
      toast({
        title: "✅ تم إنشاء الطلب!",
        description: `${selectedService.name} - $${Number(result.final_price ?? calculatedPrice.final).toFixed(2)}`,
      });
      navigate("/client");
    } catch (error: unknown) {
      toast({ title: "خطأ", description: error instanceof Error ? error.message : "تعذر إنشاء الطلب", variant: "destructive" });
    } finally {
      setOrdering(false);
    }
  };

  const gameName = games.find(g => g.id === selectedGame)?.name || "";
  const canNext = () => {
    if (step === 0) return !!selectedGame;
    if (step === 1) return !!selectedService;
    if (step === 2) return quantity >= getServiceMinQuantity(selectedService) && quantity <= getServiceMaxQuantity(selectedService);
    return true;
  };

  return (
    <div className="min-h-screen bg-background circuit-pattern" dir="rtl">
      <nav className="sticky top-0 z-20 border-b border-border/30 bg-background/90 backdrop-blur-lg">
        <div className="max-w-4xl mx-auto flex items-center justify-between px-4 py-3">
          <Link to="/" className="flex items-center gap-2">
            <img src={xproLogo} alt="XproBOOST" className="h-9" />
          </Link>
          <Button variant="ghost" size="sm" asChild>
            <Link to="/client" className="text-muted-foreground">
              <ArrowRight className="h-4 w-4 ml-1" />
              لوحة التحكم
            </Link>
          </Button>
        </div>
      </nav>

      <div className="max-w-4xl mx-auto p-4 md:p-6 space-y-6">
        {/* Header */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className="font-display text-3xl font-bold">
            طلب <span className="text-primary text-glow">تعزيز جديد</span>
          </h1>
          <p className="text-muted-foreground mt-1">اختر اللعبة والخدمة وحدد الكمية المطلوبة</p>
        </motion.div>

        {/* Progress Steps */}
        <div className="flex items-center gap-2">
          {STEPS.map((s, i) => {
            const StepIcon = s.icon;
            const isActive = i === step;
            const isDone = i < step;
            return (
              <div key={i} className="flex items-center gap-2 flex-1">
                <button
                  onClick={() => i < step && setStep(i)}
                  disabled={i > step}
                  className={cn(
                    "flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-display font-bold transition-all w-full justify-center",
                    isActive && "bg-primary/20 text-primary border border-primary/50",
                    isDone && "bg-primary/10 text-primary/70 cursor-pointer hover:bg-primary/20",
                    !isActive && !isDone && "bg-secondary/30 text-muted-foreground"
                  )}
                >
                  {isDone ? <CheckCircle className="h-4 w-4" /> : <StepIcon className="h-4 w-4" />}
                  <span className="hidden sm:inline">{s.label}</span>
                </button>
                {i < STEPS.length - 1 && <ChevronLeft className="h-4 w-4 text-muted-foreground/30 shrink-0" />}
              </div>
            );
          })}
        </div>

        {/* Step Content */}
        <AnimatePresence mode="wait">
          {/* Step 0: Choose Game */}
          {step === 0 && (
            <motion.div key="step0" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
              <Card className="glass-card">
                <CardHeader>
                  <CardTitle className="font-display text-lg flex items-center gap-2">
                    <Gamepad2 className="h-5 w-5 text-primary" />
                    اختر اللعبة
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {loading ? (
                    <div className="flex justify-center py-6"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                      {games.map((game) => (
                        <button
                          key={game.id}
                          onClick={() => {
                            setSelectedGame(game.id);
                            setSelectedService(null);
                            setQuantity(1);
                            setSelectedModifiers([]);
                            setCouponData(null);
                            setCouponCode("");
                            setCouponError("");
                          }}
                          className={cn(
                            "rounded-xl border p-4 text-center transition-all duration-200 hover:border-primary/50 hover:scale-[1.02]",
                            selectedGame === game.id
                              ? "border-primary bg-primary/10 border-glow shadow-lg shadow-primary/10"
                              : "border-border/30 bg-secondary/30"
                          )}
                        >
                          {getGameImage(game.name) ? (
                            <GameImage game={game.name} className="h-14 w-14 mx-auto mb-2 rounded-lg" />
                          ) : (
                            <Gamepad2 className={cn("h-10 w-10 mx-auto mb-2", selectedGame === game.id ? "text-primary" : "text-muted-foreground")} />
                          )}
                          <p className="font-display font-bold text-sm leading-tight">{game.name}</p>
                        </button>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          )}

          {/* Step 1: Choose Service */}
          {step === 1 && (
            <motion.div key="step1" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
              <Card className="glass-card">
                <CardHeader>
                  <CardTitle className="font-display text-lg flex items-center gap-2">
                    <Zap className="h-5 w-5 text-primary" />
                    اختر الخدمة — {gameName}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                  {services.length === 0 ? (
                    <p className="text-muted-foreground text-center py-6">لا توجد خدمات متاحة لهذه اللعبة</p>
                  ) : (
                    Object.entries(groupedServices).map(([type, svcs]) => (
                      <div key={type}>
                        <h3 className="font-display font-bold text-sm text-muted-foreground mb-3 flex items-center gap-2">
                          <span className="text-lg">{serviceTypeIcons[type] || "📦"}</span>
                          {serviceTypeLabels[type] || type}
                        </h3>
                        <div className="grid gap-2">
                          {svcs.map((svc) => (
                            <button
                              key={svc.id}
                              onClick={() => {
                                setSelectedService(svc);
                                setQuantity(getServiceMinQuantity(svc));
                                setSelectedModifiers([]);
                                setCouponData(null);
                                setCouponCode("");
                                setCouponError("");
                              }}
                              className={cn(
                                "w-full flex items-center justify-between rounded-lg border p-4 transition-all duration-200 text-right",
                                selectedService?.id === svc.id
                                  ? "border-primary bg-primary/10 border-glow"
                                  : "border-border/30 bg-secondary/30 hover:border-primary/30"
                              )}
                            >
                              <div className="flex items-center gap-3 flex-1">
                                {selectedService?.id === svc.id && <CheckCircle className="h-5 w-5 text-primary shrink-0" />}
                                <div>
                                  <p className="font-display font-bold text-sm">{svc.name}</p>
                                  {svc.description && (
                                    <p className="text-xs text-muted-foreground mt-0.5">{svc.description}</p>
                                  )}
                                  <div className="flex items-center gap-2 mt-1 flex-wrap">
                                    <Badge variant="outline" className="text-[10px]">
                                      {svc.pricing_type === "fixed" ? "سعر ثابت" : svc.pricing_type === "perUnit" ? `لكل ${svc.unit_label}` : "نطاق سعري"}
                                    </Badge>
                                    {svc.difficulty_multiplier > 1 && (
                                      <Badge variant="outline" className="text-[10px] text-yellow-400 border-yellow-400/30">
                                        <Star className="h-3 w-3 ml-0.5" />
                                        صعوبة ×{svc.difficulty_multiplier}
                                      </Badge>
                                    )}
                                  </div>
                                </div>
                              </div>
                              <div className="text-left shrink-0">
                                <p className="font-display text-lg font-bold text-primary">${svc.base_price}</p>
                                {svc.pricing_type !== "fixed" && (
                                  <p className="text-[10px] text-muted-foreground">لكل {svc.unit_label}</p>
                                )}
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </motion.div>
          )}

          {/* Step 2: Quantity + Modifiers + Notes */}
          {step === 2 && selectedService && (
            <motion.div key="step2" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-4">
              {/* Quantity */}
              {selectedService.pricing_type !== "fixed" && (
                <Card className="glass-card">
                  <CardHeader>
                    <CardTitle className="font-display text-lg flex items-center gap-2">
                      <Hash className="h-5 w-5 text-primary" />
                      حدد الكمية
                      {selectedService.unit_label && (
                        <Badge variant="outline" className="text-xs mr-2">{selectedService.unit_label}</Badge>
                      )}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center gap-4">
                      <Button
                        variant="outline" size="icon"
                        onClick={() => updateQuantity(clampServiceQuantity(selectedService, quantity - 1))}
                        disabled={quantity <= getServiceMinQuantity(selectedService)}
                        className="h-10 w-10 shrink-0"
                      >-</Button>
                      <Input
                        type="number"
                        min={getServiceMinQuantity(selectedService)}
                        max={getServiceMaxQuantity(selectedService)}
                        value={quantity}
                        onChange={(e) => updateQuantity(clampServiceQuantity(selectedService, Number(e.target.value)))}
                        className="text-center font-display text-2xl font-bold h-12"
                      />
                      <Button
                        variant="outline" size="icon"
                        onClick={() => updateQuantity(clampServiceQuantity(selectedService, quantity + 1))}
                        className="h-10 w-10 shrink-0"
                      >+</Button>
                    </div>

                    {selectedService.pricing_type === "perUnit" && (
                      <div className="bg-secondary/50 rounded-lg p-3 flex items-center justify-between">
                        <span className="text-sm text-muted-foreground">
                          {quantity} × ${selectedService.base_price} لكل {selectedService.unit_label}
                        </span>
                        <span className="font-display font-bold text-primary">${(selectedService.base_price * quantity).toFixed(2)}</span>
                      </div>
                    )}

                    {selectedService.pricing_type === "range" && selectedService.min_price && selectedService.max_price && (
                      <div className="space-y-2">
                        <Slider
                          value={[quantity]}
                          onValueChange={([v]) => updateQuantity(v)}
                          min={getServiceMinQuantity(selectedService)}
                          max={getServiceMaxQuantity(selectedService)}
                          step={1}
                          className="py-2"
                        />
                        <div className="flex justify-between text-xs text-muted-foreground">
                          <span>${selectedService.min_price}</span>
                          <span>${selectedService.max_price}</span>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* Modifiers */}
              {modifiers.length > 0 && (
                <Card className="glass-card">
                  <CardHeader>
                    <CardTitle className="font-display text-lg flex items-center gap-2">
                      <Settings2 className="h-5 w-5 text-primary" />
                      إضافات اختيارية
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {modifiers.map((mod) => (
                      <label
                        key={mod.id}
                        className={cn(
                          "flex items-center justify-between rounded-lg border p-3 cursor-pointer transition-all",
                          selectedModifiers.includes(mod.id)
                            ? "border-primary/50 bg-primary/5"
                            : "border-border/30 bg-secondary/20 hover:border-border/50"
                        )}
                      >
                        <div className="flex items-center gap-3">
                          <Checkbox
                            checked={selectedModifiers.includes(mod.id)}
                            onCheckedChange={(checked) => updateModifier(mod.id, checked === true)}
                          />
                          <div>
                            <p className="font-medium text-sm">{mod.name_ar || mod.name}</p>
                            {mod.description && <p className="text-xs text-muted-foreground">{mod.description}</p>}
                          </div>
                        </div>
                        <Badge variant="outline" className="text-primary border-primary/30">
                          +{mod.percentage_increase}%
                        </Badge>
                      </label>
                    ))}
                  </CardContent>
                </Card>
              )}

              {/* Notes */}
              <Card className="glass-card">
                <CardHeader>
                  <CardTitle className="font-display text-lg flex items-center gap-2">
                    <Info className="h-5 w-5 text-primary" />
                    ملاحظات إضافية
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <Textarea
                    placeholder="أي تفاصيل إضافية تريد إبلاغ المعزز بها... (اختياري)"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={3}
                    className="bg-secondary/30 border-border/30"
                  />
                </CardContent>
              </Card>

              {/* Coupon Code */}
              <Card className="glass-card">
                <CardHeader>
                  <CardTitle className="font-display text-lg flex items-center gap-2">
                    <Ticket className="h-5 w-5 text-primary" />
                    كوبون خصم
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {couponData ? (
                    <div className="flex items-center justify-between bg-primary/10 border border-primary/30 rounded-lg p-3">
                      <div className="flex items-center gap-2">
                        <Check className="h-5 w-5 text-primary" />
                        <div>
                          <p className="font-mono font-bold text-sm">{couponData.code}</p>
                          <p className="text-xs text-muted-foreground">
                            {couponData.discount_type === "percentage" ? `${couponData.discount_value}%` : `$${couponData.discount_value}`} خصم
                            {calculatedPrice.couponDiscount > 0 && ` (وفّرت $${calculatedPrice.couponDiscount})`}
                          </p>
                        </div>
                      </div>
                      <Button variant="ghost" size="icon" onClick={removeCoupon} className="text-destructive">
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <Input
                        value={couponCode}
                        onChange={e => { setCouponCode(e.target.value.toUpperCase()); setCouponError(""); }}
                        placeholder="أدخل كود الخصم"
                        className="font-mono bg-secondary/30 border-border/30"
                      />
                      <Button variant="outline" onClick={applyCoupon} disabled={!couponCode.trim() || checkingCoupon}>
                        {checkingCoupon ? <Loader2 className="h-4 w-4 animate-spin" /> : "تطبيق"}
                      </Button>
                    </div>
                  )}
                  {couponError && <p className="text-xs text-destructive">{couponError}</p>}
                </CardContent>
              </Card>

              {/* Live Price Preview */}
              <Card className="glass-card border-primary/30">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <DollarSign className="h-4 w-4" />
                      السعر الحالي
                    </div>
                    <p className="font-display text-2xl font-bold text-primary">${calculatedPrice.final}</p>
                  </div>
                  {(calculatedPrice.modifierTotal > 0 || calculatedPrice.quantityDiscountAmount > 0 || calculatedPrice.couponDiscount > 0) && (
                    <div className="text-xs text-muted-foreground mt-1 space-y-0.5">
                      <p>(الأساسي: ${calculatedPrice.base}{calculatedPrice.modifierTotal > 0 ? ` + الإضافات: ${calculatedPrice.modifierTotal}` : ""})</p>
                      {calculatedPrice.quantityDiscountAmount > 0 && (
                        <p className="text-gaming-green">🏷️ خصم الكمية (${calculatedPrice.quantityDiscountPercentage}%): -${calculatedPrice.quantityDiscountAmount}</p>
                      )}
                      {calculatedPrice.couponDiscount > 0 && (
                        <p className="text-primary">🎟️ خصم الكوبون: -${calculatedPrice.couponDiscount}</p>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          )}

          {/* Step 3: Confirmation */}
          {step === 3 && selectedService && (
            <motion.div key="step3" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
              <Card className="glass-card border-glow">
                <CardContent className="p-6 space-y-5">
                  <div className="text-center">
                    <ShoppingCart className="h-10 w-10 text-primary mx-auto mb-2" />
                    <h2 className="font-display text-2xl font-bold">تأكيد الطلب</h2>
                  </div>

                  <div className="space-y-3 bg-secondary/30 rounded-xl p-4">
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-muted-foreground">اللعبة</span>
                      <div className="flex items-center gap-2">
                        {getGameImage(gameName) && <GameImage game={gameName} className="h-5 w-5 rounded" />}
                        <span className="font-display font-bold text-sm">{gameName}</span>
                      </div>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-muted-foreground">الخدمة</span>
                      <span className="font-display font-bold text-sm">{selectedService.name}</span>
                    </div>
                    {selectedService.pricing_type !== "fixed" && (
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-muted-foreground">الكمية</span>
                        <span className="font-display font-bold text-sm">
                          {quantity} {selectedService.unit_label}
                        </span>
                      </div>
                    )}
                    {selectedModifiers.length > 0 && (
                      <div className="flex justify-between items-start">
                        <span className="text-sm text-muted-foreground">الإضافات</span>
                        <div className="flex flex-wrap gap-1 justify-end">
                          {selectedModifiers.map(modId => {
                            const mod = modifiers.find(m => m.id === modId);
                            return mod ? (
                              <Badge key={modId} variant="outline" className="text-[10px]">
                                {mod.name_ar || mod.name} (+{mod.percentage_increase}%)
                              </Badge>
                            ) : null;
                          })}
                        </div>
                      </div>
                    )}
                    {notes && (
                      <div className="flex justify-between items-start">
                        <span className="text-sm text-muted-foreground">ملاحظات</span>
                        <p className="text-sm text-right max-w-[60%]">{notes}</p>
                      </div>
                    )}
                    <div className="border-t border-border/30 pt-3 flex justify-between items-center">
                      <span className="text-sm text-muted-foreground">السعر الأساسي</span>
                      <span className="font-display font-bold">${calculatedPrice.base}</span>
                    </div>
                    {calculatedPrice.modifierTotal > 0 && (
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-muted-foreground">الإضافات</span>
                        <span className="font-display font-bold text-yellow-400">+${calculatedPrice.modifierTotal}</span>
                      </div>
                    )}
                    {calculatedPrice.quantityDiscountAmount > 0 && (
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-muted-foreground">خصم الكمية ({calculatedPrice.quantityDiscountPercentage}%)</span>
                        <span className="font-display font-bold text-gaming-green">-${calculatedPrice.quantityDiscountAmount}</span>
                      </div>
                    )}
                    {calculatedPrice.couponDiscount > 0 && (
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-muted-foreground flex items-center gap-1">
                          <Ticket className="h-3.5 w-3.5" />
                          كوبون ({couponData?.code})
                        </span>
                        <span className="font-display font-bold text-primary">-${calculatedPrice.couponDiscount}</span>
                      </div>
                    )}
                    <div className="border-t border-border/30 pt-3 flex justify-between items-center">
                      <span className="font-display font-bold text-lg">الإجمالي</span>
                      <span className="font-display text-3xl font-bold text-primary">${calculatedPrice.final}</span>
                    </div>
                  </div>

                  <div className="space-y-3 rounded-xl border border-border/50 p-4">
                    <div>
                      <h3 className="font-display font-bold">وسيلة الدفع</h3>
                      <p className="text-xs text-muted-foreground">اختر وسيلة دفع مفعلة قبل إرسال الطلب.</p>
                    </div>
                    {paymentMethods.length === 0 ? (
                      <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm">
                        لا توجد وسائل دفع مفعلة حاليًا. لن يتم إنشاء طلب حتى تضيف الإدارة وسيلة دفع صحيحة من لوحة التحكم.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {paymentMethods.map((method) => {
                          const details = method.details && typeof method.details === "object" && !Array.isArray(method.details)
                            ? method.details as Record<string, unknown>
                            : {};
                          const detailLabels: Record<string, string> = {
                            account_number: "رقم الحساب",
                            account_name: "اسم الحساب",
                            wallet_number: "رقم المحفظة",
                            phone_number: "رقم الهاتف",
                            bank_name: "البنك",
                            wallet_provider: "المحفظة",
                          };
                          return (
                            <label
                              key={method.id}
                              className={cn(
                                "block cursor-pointer rounded-lg border p-3 transition-colors",
                                selectedPaymentMethodId === method.id ? "border-primary bg-primary/5" : "border-border/50 hover:border-primary/40"
                              )}
                            >
                              <div className="flex items-center gap-3">
                                <input
                                  type="radio"
                                  name="payment_method"
                                  checked={selectedPaymentMethodId === method.id}
                                  onChange={() => setSelectedPaymentMethodId(method.id)}
                                  className="accent-primary"
                                />
                                <span className="text-xl">{method.icon || "💳"}</span>
                                <span className="font-display font-bold">{method.name_ar || method.name}</span>
                                <Badge variant="outline" className="mr-auto text-[10px]">
                                  {method.type === "online" ? "أونلاين" : "تحويل يدوي"}
                                </Badge>
                              </div>
                              {Object.entries(details).filter(([, value]) => typeof value === "string" || typeof value === "number").length > 0 && (
                                <div className="mt-2 space-y-1 pr-8 text-xs text-muted-foreground">
                                  {Object.entries(details)
                                    .filter(([, value]) => typeof value === "string" || typeof value === "number")
                                    .map(([key, value]) => (
                                      <p key={key}>{detailLabels[key] || key}: <span className="font-semibold text-foreground">{String(value)}</span></p>
                                    ))}
                                </div>
                              )}
                              {(method.instructions_ar || method.instructions) && (
                                <p className="mt-2 pr-8 text-xs text-muted-foreground">{method.instructions_ar || method.instructions}</p>
                              )}
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <Button
                    onClick={handleOrder}
                    disabled={ordering || !selectedPaymentMethodId || paymentMethods.length === 0}
                    className="w-full glow-red-intense font-display text-lg py-6 gradient-gaming"
                  >
                    {ordering ? <Loader2 className="animate-spin ml-2" /> : <ShoppingCart className="ml-2 h-5 w-5" />}
                    تأكيد الطلب — ${calculatedPrice.final}
                  </Button>
                </CardContent>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Navigation Buttons */}
        <div className="flex items-center justify-between">
          <Button
            variant="outline"
            onClick={() => setStep(Math.max(0, step - 1))}
            disabled={step === 0}
            className="font-display"
          >
            <ArrowRight className="h-4 w-4 ml-1" />
            السابق
          </Button>
          {step < 3 && (
            <Button
              onClick={() => setStep(step + 1)}
              disabled={!canNext()}
              className="font-display glow-primary"
            >
              التالي
              <ArrowLeft className="h-4 w-4 mr-1" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};

export default ClientOrder;
