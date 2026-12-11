import { createOrder, parseCoupon, ORDER_UNAVAILABLE } from "@/lib/orderApi";
import GameImage from "@/components/GameImage";
import { useEffect, useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle
} from "@/components/ui/alert-dialog";
import { toast } from "@/hooks/use-toast";
import { motion, AnimatePresence } from "framer-motion";
import { getGameImage } from "@/lib/gameImages";
import { getServiceMinQuantity, getServiceMaxQuantity, clampServiceQuantity } from "@/lib/servicePricing";
import {
  Gamepad2, Zap, SlidersHorizontal, ShoppingCart, ArrowLeft, ArrowRight,
  Loader2, CheckCircle, X, Ticket, LogIn, Info, CreditCard, Coins,
  ChevronDown, Star, Package, Copy, AlertCircle
} from "lucide-react";
import { cn } from "@/lib/utils";
import { getPaymentIcon } from "@/lib/paymentIcons";

// Validation schemas
const contactSchema = z.string().trim()
  .min(3, "بيانات التواصل قصيرة جداً")
  .max(100, "بيانات التواصل طويلة جداً")
  .refine(
    (v) => /^[\w@.+\-\s\u0600-\u06FF]+$/.test(v),
    "بيانات التواصل تحتوي على رموز غير مسموحة"
  );
const nameSchema = z.string().trim().max(60, "الاسم طويل جداً").optional();
const notesSchema = z.string().trim().max(500, "الملاحظات طويلة (بحد أقصى 500 حرف)").optional();


const serviceTypeIcons: Record<string, string> = {
  rank_boost: "🏆", trophy_push: "🏅", farming: "🌾", coaching: "🎓",
  challenge: "⚔️", placement: "📊", event: "🎉", top_up: "💎",
  level_boost: "⬆️", win_boost: "🏅", prestige: "👑",
};

const serviceTypeLabels: Record<string, string> = {
  rank_boost: "رفع رتبة", trophy_push: "دفع كؤوس", farming: "فارمنج",
  coaching: "تدريب", challenge: "تحديات", placement: "تصنيف",
  event: "أحداث", top_up: "شحن", level_boost: "رفع مستوى",
  win_boost: "تعزيز الفوز", prestige: "برستيج",
};

const STEPS = [
  { label: "اللعبة", icon: Gamepad2 },
  { label: "الخدمة", icon: Zap },
  { label: "التفاصيل", icon: SlidersHorizontal },
  { label: "الدفع", icon: ShoppingCart },
];

interface GuestOrderSectionProps { catalogRevision: number; }

const GuestOrderSection = ({ catalogRevision }: GuestOrderSectionProps) => {
  const { user } = useAuth();
  
  const [step, setStep] = useState(0);
  const [games, setGames] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [serviceLoading, setServiceLoading] = useState(false);
  const [modifiers, setModifiers] = useState<any[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [catalogError, setCatalogError] = useState(false);
  const [ordering, setOrdering] = useState(false);
  const [orderRequestId, setOrderRequestId] = useState(() => crypto.randomUUID());
  const [orderComplete, setOrderComplete] = useState(false);

  // Selections
  const [selectedGame, setSelectedGame] = useState<string | null>(null);
  const [selectedService, setSelectedService] = useState<any | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [selectedModifiers, setSelectedModifiers] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [couponData, setCouponData] = useState<any>(null);
  const [couponError, setCouponError] = useState("");
  const [checkingCoupon, setCheckingCoupon] = useState(false);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<string | null>(null);

  // Guest info (required for guests, optional if logged in)
  const [guestName, setGuestName] = useState("");
  const [guestContact, setGuestContact] = useState("");

  // Validation errors + confirm dialog
  const [errors, setErrors] = useState<{ contact?: string; name?: string; notes?: string }>({});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [completedOrderId, setCompletedOrderId] = useState<string | null>(null);
  const [draftReady, setDraftReady] = useState(false);

  // Keep non-sensitive order selections while the customer signs in.
  useEffect(() => {
    try {
      const rawDraft = sessionStorage.getItem("xproboost_order_draft");
      if (rawDraft) {
        const draft = JSON.parse(rawDraft);
        if (draft && typeof draft === "object") {
          if (typeof draft.step === "number" && draft.step >= 0 && draft.step <= 3) setStep(draft.step);
          if (typeof draft.selectedGame === "string") setSelectedGame(draft.selectedGame);
          if (draft.selectedService && typeof draft.selectedService.id === "string") setSelectedService(draft.selectedService);
          if (typeof draft.quantity === "number" && Number.isFinite(draft.quantity)) setQuantity(draft.quantity);
          if (Array.isArray(draft.selectedModifiers)) setSelectedModifiers(draft.selectedModifiers.filter((id: unknown) => typeof id === "string"));
          if (typeof draft.couponCode === "string") setCouponCode(draft.couponCode.slice(0, 80));
          if (draft.couponData && typeof draft.couponData === "object") setCouponData(draft.couponData);
          if (typeof draft.selectedPaymentMethod === "string") setSelectedPaymentMethod(draft.selectedPaymentMethod);
          if (typeof draft.orderRequestId === "string") setOrderRequestId(draft.orderRequestId);
        }
      }
    } catch {
      sessionStorage.removeItem("xproboost_order_draft");
    } finally {
      setDraftReady(true);
    }
  }, []);

  useEffect(() => {
    if (!draftReady) return;
    if (orderComplete) {
      sessionStorage.removeItem("xproboost_order_draft");
      return;
    }
    try {
      sessionStorage.setItem("xproboost_order_draft", JSON.stringify({
        step, selectedGame, selectedService, quantity, selectedModifiers,
        couponCode, couponData, selectedPaymentMethod, orderRequestId,
      }));
    } catch {
      // Checkout remains usable if browser session storage is unavailable.
    }
  }, [draftReady, orderComplete, step, selectedGame, selectedService, quantity, selectedModifiers, couponCode, couponData, selectedPaymentMethod, orderRequestId]);

  useEffect(() => {
    let active = true;
    const loadOrderCatalog = async () => {
      setLoading(true);
      setCatalogError(false);
      try {
        const [gamesRes, serviceGamesRes, modsRes, pmRes] = await Promise.all([
          supabase.from("games").select("*").eq("is_active", true).order("name"),
          supabase.from("services").select("game_id").eq("is_active", true),
          supabase.from("dynamic_modifiers").select("*").eq("is_active", true).order("sort_order"),
          supabase.rpc("get_public_payment_methods"),
        ]);

        if (!active) return;
        if (gamesRes.error || serviceGamesRes.error || modsRes.error || pmRes.error) {
          setCatalogError(true);
          setLoading(false);
          return;
        }

        const serviceGameIds = new Set((serviceGamesRes.data || []).map((service) => service.game_id));
        setGames((gamesRes.data || []).filter((game) => serviceGameIds.has(game.id)));
        const nextModifiers = modsRes.data || [];
        setModifiers(nextModifiers);
        setSelectedModifiers((current) => current.filter((id) => nextModifiers.some((modifier) => modifier.id === id)));
        setPaymentMethods((pmRes.data as any[]) || []);
      } catch {
        if (active) setCatalogError(true);
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadOrderCatalog();
    return () => { active = false; };
  }, [catalogRevision]);

  useEffect(() => {
    let active = true;
    if (!selectedGame) { setServices([]); setServiceLoading(false); return; }
    setServices([]);
    setServiceLoading(true);
    void (async () => {
      try {
        const { data, error } = await supabase.from("services").select("*").eq("game_id", selectedGame).eq("is_active", true).order("sort_order");
        if (active) setServices(error ? [] : data || []);
      } catch {
        if (active) setServices([]);
      } finally {
        if (active) setServiceLoading(false);
      }
    })();
    return () => { active = false; };
  }, [selectedGame, catalogRevision]);

  useEffect(() => {
    if (serviceLoading || !selectedService) return;
    const refreshedService = services.find((service) => service.id === selectedService.id);
    if (!refreshedService) {
      setSelectedService(null);
      setSelectedModifiers([]);
      setCouponData(null);
      setCouponCode("");
      return;
    }
    const pricingChanged =
      refreshedService.base_price !== selectedService.base_price ||
      refreshedService.difficulty_multiplier !== selectedService.difficulty_multiplier ||
      refreshedService.commission_rate !== selectedService.commission_rate;

    if (refreshedService !== selectedService) {
      setSelectedService(refreshedService);
    }
    if (pricingChanged) setCouponData(null);
  }, [services, serviceLoading, selectedService]);

  useEffect(() => {
    if (selectedPaymentMethod && !paymentMethods.some((method) => method.id === selectedPaymentMethod)) {
      setSelectedPaymentMethod(null);
    }
  }, [paymentMethods, selectedPaymentMethod]);

  useEffect(() => {
    if (loading || !selectedGame) return;
    if (!games.some((game) => game.id === selectedGame)) {
      setSelectedGame(null);
      setSelectedService(null);
      setSelectedModifiers([]);
      setCouponData(null);
      setCouponCode("");
      setStep(0);
    }
  }, [games, loading, selectedGame]);

  const applyCoupon = async () => {
    if (!couponCode.trim()) return;
    setCheckingCoupon(true);
    setCouponError("");
    setCouponData(null);
    const baseForValidation = calculatedPrice.subtotalBeforeCoupon || 0;
    const { data, error } = await supabase.rpc("validate_coupon", {
      _code: couponCode.toUpperCase().trim(),
      _base_amount: baseForValidation,
    });
    if (error || !data) {
      setCouponError("تعذّر التحقق من الكود");
      setCheckingCoupon(false);
      return;
    }
    const result = data as any;
    if (!result.valid) {
      const reasons: Record<string, string> = {
        not_found: "كود غير صالح",
        expired: "كوبون منتهي",
        used_up: "تم استنفاذ الاستخدامات",
        min_order: `الحد الأدنى للطلب $${result.min_order_amount || 0}`,
      };
      setCouponError(reasons[result.reason] || "كود غير صالح");
      setCheckingCoupon(false);
      return;
    }
    setCouponData({
      code: result.code,
      discount_type: result.discount_type,
      discount_value: Number(result.discount_value),
      discount_amount: Number(result.discount_amount),
    });
    setCheckingCoupon(false);
  };


  const removeCoupon = () => { setCouponData(null); setCouponCode(""); setCouponError(""); };

  const groupedServices = useMemo(() => {
    const groups: Record<string, any[]> = {};
    services.forEach(s => {
      const type = s.service_type || "other";
      if (!groups[type]) groups[type] = [];
      groups[type].push(s);
    });
    return groups;
  }, [services]);

  const calculatedPrice = useMemo(() => {
    if (!selectedService) return { base: 0, modifierTotal: 0, couponDiscount: 0, final: 0, commission: 0, boosterProfit: 0, subtotalBeforeCoupon: 0 };
    let base = selectedService.base_price;
    if (selectedService.pricing_type === "perUnit" || selectedService.pricing_type === "range") {
      base = selectedService.base_price * quantity;
    }
    base *= selectedService.difficulty_multiplier || 1;
    let modifierPercent = 0;
    selectedModifiers.forEach(modId => {
      const mod = modifiers.find(m => m.id === modId);
      if (mod) modifierPercent += mod.percentage_increase;
    });
    const modifierTotal = base * (modifierPercent / 100);
    const subtotalBeforeCoupon = base + modifierTotal;
    let couponDiscount = 0;
    if (couponData?.discount_amount) {
      couponDiscount = Math.min(Number(couponData.discount_amount), subtotalBeforeCoupon);
    }
    const final = Math.max(subtotalBeforeCoupon - couponDiscount, 0);
    const commission = final * ((selectedService.commission_rate || 15) / 100);
    const boosterProfit = final - commission;
    const r = (n: number) => Math.round(n * 100) / 100;
    return { base: r(base), modifierTotal: r(modifierTotal), couponDiscount: r(couponDiscount), subtotalBeforeCoupon: r(subtotalBeforeCoupon), final: r(final), commission: r(commission), boosterProfit: r(boosterProfit) };
  }, [selectedService, quantity, selectedModifiers, modifiers, couponData]);

  const validateStep2 = (): boolean => {
    const e: typeof errors = {};
    if (notes) {
      const r = notesSchema.safeParse(notes);
      if (!r.success) e.notes = r.error.issues[0].message;
    }
    if (!user) {
      if (guestName) {
        const r = nameSchema.safeParse(guestName);
        if (!r.success) e.name = r.error.issues[0].message;
      }
      if (guestContact) {
        const r = contactSchema.safeParse(guestContact);
        if (!r.success) e.contact = r.error.issues[0].message;
      }
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleOrder = async () => {
    setConfirmOpen(false);
    if (!user) {
      toast({
        title: "سجّل الدخول أولاً",
        description: "تم حفظ اختياراتك مؤقتًا على هذا الجهاز. سجّل الدخول لإتمام الطلب بأمان.",
      });
      return;
    }
    setOrdering(true);
    try {
      if (!selectedService || !selectedPaymentMethod) {
        throw new Error("order_details_required");
      }
      if (quantity < getServiceMinQuantity(selectedService) || quantity > getServiceMaxQuantity(selectedService)) {
        throw new Error("service_quantity_out_of_range");
      }
      const { data, error } = await createOrder({
        _service_id: selectedService.id,
        _quantity: quantity,
        _selected_modifiers: selectedModifiers,
        _coupon_code: couponData?.code || null,
        _payment_method_id: selectedPaymentMethod,
        _notes: notes || null,
        _guest_name: guestName || (user?.user_metadata?.display_name ?? user?.email?.split("@")[0]) || null,
        _guest_contact: guestContact || user?.email || null,
        _request_id: orderRequestId,
      });
      if (error) throw error;

      const result = data as { order_id?: string; final_price?: number; replayed?: boolean } | null;
      if (!result?.order_id) throw new Error("order_creation_unconfirmed");
      setCompletedOrderId(result.order_id);
      setOrderRequestId(crypto.randomUUID());
      setOrderComplete(true);
      toast({
        title: "✅ تم إنشاء الطلب!",
        description: `${selectedService.name} - ${Number(result.final_price ?? calculatedPrice.final).toFixed(2)}`,
      });
    } catch (error: any) {
      const knownMessages: Record<string, string> = {
        guest_contact_required: "يرجى إدخال بيانات تواصل صحيحة",
        order_details_required: "اختر الخدمة وطريقة الدفع أولاً",
        service_quantity_out_of_range: "الكمية خارج الحدود المسموحة لهذه الخدمة",
        service_min_price_not_met: "الكمية أقل من الحد الأدنى للخدمة",
        service_max_price_exceeded: "الكمية تتجاوز الحد الأقصى للخدمة",
        order_rate_limited: "وصلت إلى الحد المؤقت للطلبات. حاول مرة أخرى بعد قليل",
        service_unavailable: "الخدمة لم تعد متاحة. حدّث الصفحة واختر خدمة أخرى",
        payment_method_unavailable: "طريقة الدفع لم تعد متاحة. اختر طريقة أخرى",
        modifier_unavailable: "إحدى الإضافات لم تعد متاحة. حدّث الاختيارات",
        coupon_invalid: "الكوبون غير صالح",
        coupon_expired: "انتهت صلاحية الكوبون",
        coupon_exhausted: "تم استنفاذ استخدامات الكوبون",
        coupon_min_order_not_met: "قيمة الطلب أقل من الحد الأدنى للكوبون",
        account_blocked: "لا يمكن إنشاء طلب لهذا الحساب حالياً",
        idempotency_key_conflict: "تعذر التحقق من إعادة المحاولة. أعد تحميل النموذج",
      };
      const msg = (error?.message === ORDER_UNAVAILABLE ? ORDER_UNAVAILABLE : knownMessages[error?.message]) || "تعذر تأكيد الطلب. حاول مرة أخرى أو تواصل مع الدعم.";
      toast({ title: "خطأ", description: msg, variant: "destructive" });
    } finally {
      setOrdering(false);
    }
  };




  const resetOrder = () => {
    setStep(0);
    setSelectedGame(null);
    setSelectedService(null);
    setQuantity(1);
    setOrderRequestId(crypto.randomUUID());
    setSelectedModifiers([]);
    setNotes("");
    setCouponCode("");
    setCouponData(null);
    setCouponError("");
    setSelectedPaymentMethod(null);
    setGuestName("");
    setGuestContact("");
    setErrors({});
    setCompletedOrderId(null);
    setOrderComplete(false);
  };

  const gameName = games.find(g => g.id === selectedGame)?.name || "";
  const canNext = () => {
    if (step === 0) return !!selectedGame;
    if (step === 1) return !!selectedService;
    if (step === 2) {
      if (quantity < 1) return false;
      if (notes && !notesSchema.safeParse(notes).success) return false;
      if (!user) {
        if (guestContact && !contactSchema.safeParse(guestContact).success) return false;
        if (guestName && !nameSchema.safeParse(guestName).success) return false;
      }
      return true;
    }
    if (step === 3) return !!selectedPaymentMethod;
    return true;
  };

  const handleNext = () => {
    if (step === 2 && !validateStep2()) {
      toast({ title: "تحقق من البيانات", description: "يرجى تصحيح الحقول المميزة قبل المتابعة", variant: "destructive" });
      return;
    }
    setStep(step + 1);
  };

  if (loading) return (
    <div className="flex justify-center py-20" role="status" aria-label="جارٍ تحميل كتالوج الطلب">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );

  if (catalogError || games.length === 0 || paymentMethods.length === 0) {
    const title = catalogError
      ? "تعذّر تحميل خيارات الطلب"
      : games.length === 0
        ? "لا توجد خدمات متاحة للطلب حاليًا"
        : "الطلبات متوقفة مؤقتًا";
    const description = catalogError
      ? "حدثت مشكلة أثناء تحميل الكتالوج أو وسائل الدفع. لم يتم إرسال أي طلب. حاول تحديث الصفحة أو تواصل مع الدعم."
      : games.length === 0
        ? "الألعاب التي لا تحتوي على خدمات نشطة لا تظهر كخيارات طلب. سنعرض الخدمات هنا تلقائيًا بعد تفعيلها."
        : "لا توجد وسيلة دفع مفعّلة حاليًا، لذلك لا يمكن تأكيد طلب جديد. تواصل مع الدعم للاستفسار عن التوفر.";
    return (
      <section id="order" className="relative z-10 mx-auto max-w-4xl px-4 py-16 sm:px-6 sm:py-20" aria-live="polite">
        <div className="glass-card rounded-2xl border border-primary/20 p-6 text-center shadow-[0_20px_70px_-35px_hsl(var(--primary)/0.35)] sm:p-10">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-primary/25 bg-primary/10">
            {catalogError ? <AlertCircle className="h-8 w-8 text-primary" /> : <ShoppingCart className="h-8 w-8 text-primary" />}
          </div>
          <h3 className="mb-3 font-display text-xl font-black sm:text-2xl">{title}</h3>
          <p className="mx-auto mb-6 max-w-xl text-sm leading-7 text-muted-foreground">{description}</p>
          <div className="flex flex-col justify-center gap-3 sm:flex-row">
            <Button variant="outline" onClick={() => window.location.reload()} className="border-primary/30">
              إعادة المحاولة
            </Button>
            <Button asChild className="glow-primary">
              <a href="https://t.me/XPROBOOSTBOT" target="_blank" rel="noopener noreferrer">
                تواصل عبر تيليجرام
              </a>
            </Button>
          </div>
        </div>
      </section>
    );
  }

  const completedPaymentMethod = paymentMethods.find((method) => method.id === selectedPaymentMethod);
  const paymentDetails = completedPaymentMethod?.details && typeof completedPaymentMethod.details === "object"
    ? Object.entries(completedPaymentMethod.details as Record<string, unknown>).filter(([, value]) => value !== null && value !== undefined && String(value).trim() !== "")
    : [];

  if (orderComplete) {
    return (
      <section id="order" className="relative z-10 max-w-4xl mx-auto px-6 py-20">
        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="glass-card rounded-2xl border-glow p-10 text-center">
          <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-green-500/10 border-2 border-green-500/30">
            <CheckCircle className="h-10 w-10 text-green-500" />
          </div>
          <h3 className="font-display text-3xl font-bold mb-3">تم تسجيل طلبك بنجاح! 🎉</h3>
          {completedOrderId && (
            <div className="mx-auto mb-4 max-w-md">
              <div className="flex items-center justify-between gap-2 rounded-lg bg-secondary/40 border border-primary/20 p-3">
                <div className="text-right">
                  <p className="text-[10px] text-muted-foreground">رقم الطلب</p>
                  <p className="font-mono text-sm font-bold text-primary" dir="ltr">
                    #{completedOrderId.slice(0, 8).toUpperCase()}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    navigator.clipboard.writeText(completedOrderId);
                    toast({ title: "تم النسخ", description: "تم نسخ رقم الطلب" });
                  }}
                  aria-label="نسخ رقم الطلب"
                >
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
          <div className="mx-auto mb-6 max-w-xl space-y-4 text-right">
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4">
              <p className="font-semibold text-amber-600">حالة الدفع: بانتظار المراجعة</p>
              <p className="mt-1 text-sm text-muted-foreground">تم تسجيل الطلب فقط. لا تبدأ عملية التنفيذ إلا بعد مراجعة التحويل وتأكيده من الإدارة.</p>
            </div>
            {completedPaymentMethod && (
              <div className="rounded-xl border border-primary/20 bg-secondary/30 p-4 space-y-3">
                <div>
                  <h4 className="font-bold">تعليمات الدفع — {completedPaymentMethod.name_ar || completedPaymentMethod.name}</h4>
                  {completedPaymentMethod.instructions_ar && (
                    <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">{completedPaymentMethod.instructions_ar}</p>
                  )}
                </div>
                {paymentDetails.length > 0 && (
                  <dl className="space-y-2 text-sm">
                    {paymentDetails.map(([key, value]) => (
                      <div key={key} className="flex flex-wrap justify-between gap-2 border-t border-border/40 pt-2">
                        <dt className="text-muted-foreground">{key}</dt>
                        <dd className="font-medium break-all" dir="auto">{String(value)}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>
            )}
          </div>
          <p className="text-muted-foreground mb-6 max-w-md mx-auto">
            احتفظ برقم الطلب. سيتم التواصل معك لتأكيد الدفع وبدء التنفيذ بعد المراجعة.
            {!user && " سجّل دخولك لتتابع طلبك مباشرة من لوحة التحكم."}
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Button onClick={resetOrder} variant="outline" className="border-primary/30">
              طلب جديد
            </Button>
            {!user && (
              <Button asChild className="glow-primary">
                <Link to="/login?tab=register">
                  <LogIn className="h-4 w-4 ml-2" />
                  إنشاء حساب لمتابعة الطلب
                </Link>
              </Button>
            )}
          </div>
        </motion.div>
      </section>
    );
  }

  return (
    <section id="order" className="relative z-10 max-w-6xl mx-auto px-6 py-20">
      <motion.div initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} className="text-center mb-10">
        <h2 className="font-display text-4xl md:text-5xl font-bold mb-4">
          اطلب <span className="text-primary text-glow">الآن</span>
        </h2>
        <p className="text-muted-foreground text-lg max-w-xl mx-auto">
          اختر لعبتك والخدمة المطلوبة، ثم سجّل الدخول لتأكيد طلبك بأمان.
        </p>
      </motion.div>

      {/* Login recommendation banner */}
      {!user && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mb-8 mx-auto max-w-3xl">
          <div className="flex items-center gap-3 p-4 rounded-xl bg-primary/5 border border-primary/20">
            <Info className="h-5 w-5 text-primary shrink-0" />
            <p className="text-sm text-muted-foreground flex-1">
              <span className="text-foreground font-medium">سجّل دخولك</span> لتتابع طلباتك، تحصل على خصومات حصرية، وتكسب نقاط إحالة!
            </p>
            <Button asChild size="sm" variant="outline" className="border-primary/30 shrink-0">
              <Link to="/login">
                <LogIn className="h-3 w-3 ml-1" />
                دخول
              </Link>
            </Button>
          </div>
        </motion.div>
      )}

      {/* Step indicators */}
      <div className="flex items-center justify-center gap-2 mb-8 max-w-md mx-auto">
        {STEPS.map((s, i) => {
          const Icon = s.icon;
          const isActive = i === step;
          const isDone = i < step;
          return (
            <div key={i} className="flex items-center gap-2 flex-1">
              <button
                onClick={() => { if (isDone) setStep(i); }}
                aria-label={`الخطوة ${i + 1}: ${s.label}${isActive ? " (الحالية)" : isDone ? " (مكتملة)" : ""}`}
                aria-current={isActive ? "step" : undefined}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-all w-full justify-center",
                  isActive && "bg-primary/15 text-primary border border-primary/30",
                  isDone && "bg-green-500/10 text-green-400 border border-green-500/20 cursor-pointer hover:bg-green-500/15",
                  !isActive && !isDone && "bg-secondary/50 text-muted-foreground border border-border/30"
                )}
              >
                {isDone ? <CheckCircle className="h-3.5 w-3.5" /> : <Icon className="h-3.5 w-3.5" />}
                <span className="hidden sm:inline">{s.label}</span>
              </button>
            </div>
          );
        })}
      </div>

      {/* Step content */}
      <AnimatePresence mode="wait">
        <motion.div key={step} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} transition={{ duration: 0.3 }}>

          {/* Step 0: Game selection */}
          {step === 0 && (
            <div className="max-w-4xl mx-auto">
              <h3 className="font-display text-xl font-bold mb-6 text-center">اختر اللعبة</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                {games.map(game => {
                  const img = getGameImage(game.name);
                  const isSelected = selectedGame === game.id;
                  return (
                    <motion.button
                      key={game.id}
                      whileHover={{ y: -4, scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => { setSelectedGame(game.id); setSelectedService(null); setStep(1); }}
                      className={cn(
                        "relative rounded-xl overflow-hidden border-2 transition-all text-center p-4",
                        isSelected ? "border-primary bg-primary/10 glow-primary" : "border-border/30 bg-card/60 hover:border-primary/30"
                      )}
                    >
                      <div className="flex items-center justify-center h-20 mb-3">
                        {img ? (
                          <GameImage game={game.name} className="h-16 w-16" />
                        ) : (
                          <Gamepad2 className="h-12 w-12 text-primary/30" />
                        )}
                      </div>
                      <p className="font-display font-bold text-sm">{game.name}</p>
                      <div className="flex items-center justify-center gap-1 mt-1">
                        <span className="h-1.5 w-1.5 rounded-full bg-green-500 animate-pulse" />
                        <span className="text-[10px] text-muted-foreground">متاح</span>
                      </div>
                    </motion.button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Step 1: Service selection */}
          {step === 1 && (
            <div className="max-w-3xl mx-auto">
              <div className="flex items-center gap-2 mb-6">
                <Button variant="ghost" size="sm" onClick={() => setStep(0)}>
                  <ArrowRight className="h-4 w-4" />
                </Button>
                <h3 className="font-display text-xl font-bold">
                  خدمات {gameName}
                </h3>
              </div>

              {serviceLoading ? (
                <div className="flex justify-center rounded-xl border border-border/40 bg-card/40 py-10" role="status">
                  <Loader2 className="h-7 w-7 animate-spin text-primary" />
                </div>
              ) : Object.keys(groupedServices).length === 0 ? (
                <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-6 text-center">
                  <AlertCircle className="mx-auto mb-3 h-7 w-7 text-amber-500" />
                  <p className="font-display font-bold">الخدمات غير متاحة لهذه اللعبة حاليًا</p>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">اختر لعبة أخرى من الكتالوج النشط أو تواصل مع الدعم.</p>
                  <Button asChild variant="outline" className="mt-4 border-primary/30">
                    <a href="https://t.me/XPROBOOSTBOT" target="_blank" rel="noopener noreferrer">تواصل عبر تيليجرام</a>
                  </Button>
                </div>
              ) : Object.entries(groupedServices).map(([type, svcs]) => (
                <div key={type} className="mb-6">
                  <div className="flex items-center gap-2 mb-3">
                    <span className="text-lg">{serviceTypeIcons[type] || "📦"}</span>
                    <h4 className="font-display font-bold text-foreground">
                      {serviceTypeLabels[type] || type}
                    </h4>
                    <Badge variant="secondary" className="text-[10px]">{svcs.length}</Badge>
                  </div>
                  <div className="grid gap-3">
                    {svcs.map(service => (
                      <motion.button
                        key={service.id}
                        whileHover={{ scale: 1.01 }}
                        whileTap={{ scale: 0.99 }}
                        onClick={() => { setSelectedService(service); setQuantity(getServiceMinQuantity(service)); setSelectedModifiers([]); setStep(2); }}
                        className={cn(
                          "flex items-center justify-between p-4 rounded-xl border transition-all text-right w-full",
                          selectedService?.id === service.id
                            ? "border-primary bg-primary/10"
                            : "border-border/30 bg-card/60 hover:border-primary/20"
                        )}
                      >
                        <div className="flex-1">
                          <p className="font-display font-bold text-sm">{service.name}</p>
                          {service.description && (
                            <p className="text-xs text-muted-foreground mt-1 line-clamp-1">{service.description}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-display font-bold text-primary text-sm">
                            ${service.base_price}
                          </span>
                          {service.unit_label && (
                            <span className="text-[10px] text-muted-foreground">/{service.unit_label}</span>
                          )}
                        </div>
                      </motion.button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Step 2: Details */}
          {step === 2 && selectedService && (
            <div className="max-w-2xl mx-auto space-y-6">
              <div className="flex items-center gap-2 mb-2">
                <Button variant="ghost" size="sm" onClick={() => setStep(1)}>
                  <ArrowRight className="h-4 w-4" />
                </Button>
                <h3 className="font-display text-xl font-bold">تفاصيل الطلب</h3>
              </div>

              {/* Service summary */}
              <div className="glass-card rounded-xl p-4 border-glow">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-display font-bold">{selectedService.name}</p>
                    <p className="text-xs text-muted-foreground">{gameName}</p>
                  </div>
                  <span className="font-display font-bold text-primary">${selectedService.base_price}</span>
                </div>
              </div>

              {/* Quantity */}
              {(selectedService.pricing_type === "perUnit" || selectedService.pricing_type === "range") && (
                <div className="glass-card rounded-xl p-4 border-glow">
                  <label className="font-display font-bold text-sm mb-3 block">
                    الكمية {selectedService.unit_label && `(${selectedService.unit_label})`}
                  </label>
                  <div className="flex items-center gap-4">
                    <Slider
                      value={[quantity]}
                      onValueChange={([v]) => setQuantity(v)}
                      min={1}
                      max={selectedService.max_price ? Math.floor(selectedService.max_price / selectedService.base_price) : 100}
                      step={1}
                      className="flex-1"
                    />
                    <Input
                      type="number"
                      value={quantity}
                      onChange={e => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                      className="w-20 text-center bg-secondary/50 border-border/50"
                    />
                  </div>
                </div>
              )}

              {/* Modifiers */}
              {modifiers.length > 0 && (
                <div className="glass-card rounded-xl p-4 border-glow">
                  <label className="font-display font-bold text-sm mb-3 block">إضافات اختيارية</label>
                  <div className="grid gap-2">
                    {modifiers.map(mod => (
                      <label key={mod.id} className={cn(
                        "flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-all",
                        selectedModifiers.includes(mod.id)
                          ? "border-primary/50 bg-primary/5"
                          : "border-border/30 hover:border-border/50"
                      )}>
                        <Checkbox
                          checked={selectedModifiers.includes(mod.id)}
                          onCheckedChange={(checked) => {
                            setSelectedModifiers(prev =>
                              checked ? [...prev, mod.id] : prev.filter(id => id !== mod.id)
                            );
                          }}
                        />
                        <div className="flex-1">
                          <p className="text-sm font-medium">{mod.name_ar || mod.name}</p>
                          {mod.description && <p className="text-xs text-muted-foreground">{mod.description}</p>}
                        </div>
                        <Badge variant="secondary" className="text-[10px]">+{mod.percentage_increase}%</Badge>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {/* Coupon */}
              <div className="glass-card rounded-xl p-4 border-glow">
                <label className="font-display font-bold text-sm mb-3 block">
                  <Ticket className="h-4 w-4 inline ml-1" />
                  كود خصم
                </label>
                {couponData ? (
                  <div className="flex items-center gap-2 p-3 rounded-lg bg-green-500/10 border border-green-500/20">
                    <CheckCircle className="h-4 w-4 text-green-500" />
                    <span className="text-sm text-green-400 flex-1">
                      {couponData.code} — خصم {couponData.discount_type === "percentage" ? `${couponData.discount_value}%` : `$${couponData.discount_value}`}
                    </span>
                    <Button size="sm" variant="ghost" onClick={removeCoupon}><X className="h-3 w-3" /></Button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <Input
                      value={couponCode}
                      onChange={e => setCouponCode(e.target.value)}
                      placeholder="أدخل الكود"
                      dir="ltr"
                      className="bg-secondary/50 border-border/50"
                    />
                    <Button onClick={applyCoupon} disabled={checkingCoupon} variant="outline" className="border-primary/30 shrink-0">
                      {checkingCoupon ? <Loader2 className="h-4 w-4 animate-spin" /> : "تطبيق"}
                    </Button>
                  </div>
                )}
                {couponError && <p className="text-xs text-destructive mt-2">{couponError}</p>}
              </div>

              {/* Notes */}
              <div className="glass-card rounded-xl p-4 border-glow">
                <div className="flex items-center justify-between mb-3">
                  <label className="font-display font-bold text-sm">ملاحظات (اختياري)</label>
                  <span className={cn("text-[10px]", notes.length > 500 ? "text-destructive" : "text-muted-foreground")}>
                    {notes.length}/500
                  </span>
                </div>
                <Textarea
                  value={notes}
                  onChange={e => { setNotes(e.target.value); if (errors.notes) setErrors({ ...errors, notes: undefined }); }}
                  placeholder="أي تفاصيل إضافية..."
                  maxLength={500}
                  aria-invalid={!!errors.notes}
                  className={cn("bg-secondary/50 border-border/50 min-h-[80px]", errors.notes && "border-destructive")}
                />
                {errors.notes && (
                  <p className="text-xs text-destructive mt-2 flex items-center gap-1">
                    <AlertCircle className="h-3 w-3" />{errors.notes}
                  </p>
                )}
              </div>

              {/* Guest contact info */}
              {!user && (
                <div className="glass-card rounded-xl p-4 border-glow">
                  <label className="font-display font-bold text-sm mb-1 block">
                    بيانات التواصل <span className="text-destructive">*</span>
                  </label>
                  <p className="text-xs text-muted-foreground mb-3">مطلوبة ليتم التواصل معك بخصوص الطلب والدفع</p>
                  <div className="grid gap-3">
                    <div>
                      <Input
                        value={guestName}
                        onChange={e => { setGuestName(e.target.value); if (errors.name) setErrors({ ...errors, name: undefined }); }}
                        placeholder="اسمك (اختياري)"
                        maxLength={60}
                        aria-invalid={!!errors.name}
                        className={cn("bg-secondary/50 border-border/50", errors.name && "border-destructive")}
                      />
                      {errors.name && (
                        <p className="text-xs text-destructive mt-1 flex items-center gap-1">
                          <AlertCircle className="h-3 w-3" />{errors.name}
                        </p>
                      )}
                    </div>
                    <div>
                      <Input
                        value={guestContact}
                        onChange={e => { setGuestContact(e.target.value); if (errors.contact) setErrors({ ...errors, contact: undefined }); }}
                        placeholder="يوزر تلجرام / إيميل / رقم موبايل *"
                        dir="ltr"
                        maxLength={100}
                        required
                        aria-invalid={!!errors.contact}
                        className={cn("bg-secondary/50 border-border/50", errors.contact && "border-destructive")}
                      />
                      {errors.contact && (
                        <p className="text-xs text-destructive mt-1 flex items-center gap-1">
                          <AlertCircle className="h-3 w-3" />{errors.contact}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Price summary */}
              <div className="glass-card rounded-xl p-4 border-glow bg-primary/5">
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">السعر الأساسي</span>
                    <span>${calculatedPrice.base}</span>
                  </div>
                  {calculatedPrice.modifierTotal > 0 && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">الإضافات</span>
                      <span>+${calculatedPrice.modifierTotal}</span>
                    </div>
                  )}
                  {calculatedPrice.couponDiscount > 0 && (
                    <div className="flex justify-between text-green-400">
                      <span>خصم الكوبون</span>
                      <span>-${calculatedPrice.couponDiscount}</span>
                    </div>
                  )}
                  <div className="flex justify-between pt-2 border-t border-border/30 font-display font-bold text-lg">
                    <span>الإجمالي</span>
                    <span className="text-primary">${calculatedPrice.final}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Step 3: Payment */}
          {step === 3 && (
            <div className="max-w-2xl mx-auto space-y-6">
              <div className="flex items-center gap-2 mb-2">
                <Button variant="ghost" size="sm" onClick={() => setStep(2)}>
                  <ArrowRight className="h-4 w-4" />
                </Button>
                <h3 className="font-display text-xl font-bold">تأكيد الطلب والدفع</h3>
              </div>

              {/* Order summary */}
              <div className="glass-card rounded-xl p-5 border-glow">
                <h4 className="font-display font-bold mb-4">ملخص الطلب</h4>
                <div className="space-y-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">اللعبة</span>
                    <span className="font-medium">{gameName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">الخدمة</span>
                    <span className="font-medium">{selectedService?.name}</span>
                  </div>
                  {quantity > 1 && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">الكمية</span>
                      <span className="font-medium">{quantity}</span>
                    </div>
                  )}
                  <div className="flex justify-between pt-2 border-t border-border/30 font-display font-bold text-xl">
                    <span>الإجمالي</span>
                    <span className="text-primary">${calculatedPrice.final}</span>
                  </div>
                </div>
              </div>

              {/* Payment methods — visual radio cards */}
              {paymentMethods.length > 0 && (
                <div className="glass-card rounded-2xl p-5 border-glow">
                  <h4 className="font-display font-bold mb-4 flex items-center gap-2">
                    <CreditCard className="h-4 w-4 text-primary" />
                    اختر طريقة الدفع
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {paymentMethods.map(pm => {
                      const icon = getPaymentIcon(pm);
                      const isActive = selectedPaymentMethod === pm.id;
                      return (
                        <button
                          key={pm.id}
                          type="button"
                          onClick={() => setSelectedPaymentMethod(pm.id)}
                          className={cn(
                            "group relative flex flex-col items-center gap-2 rounded-2xl border-2 p-3 transition-all text-center overflow-hidden",
                            isActive
                              ? "border-primary bg-primary/10 shadow-[0_0_25px_hsl(0_85%_50%/0.4)] -translate-y-0.5"
                              : "border-border/40 hover:border-primary/50 hover:bg-primary/5"
                          )}
                        >
                          {isActive && (
                            <span className="absolute top-2 left-2 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                              <CheckCircle className="h-3.5 w-3.5" />
                            </span>
                          )}
                          <div className="relative flex h-14 w-14 items-center justify-center">
                            {icon ? (
                              <img
                                src={icon}
                                alt={pm.name_ar}
                                width={56}
                                height={56}
                                loading="lazy"
                                className={cn(
                                  "h-14 w-14 object-contain transition-transform",
                                  isActive && "scale-110 drop-shadow-[0_0_10px_hsl(0_85%_50%/0.8)]"
                                )}
                              />
                            ) : (
                              <span className="text-3xl">{pm.icon || "💳"}</span>
                            )}
                          </div>
                          <span className={cn("text-xs font-semibold leading-tight", isActive && "text-primary")}>
                            {pm.name_ar}
                          </span>
                          {pm.processing_time_ar && (
                            <span className="text-[10px] text-muted-foreground">{pm.processing_time_ar}</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}


              {/* Submit */}
              <Button
                onClick={() => {
                  if (!selectedPaymentMethod) {
                    toast({ title: "اختر طريقة الدفع", description: "يرجى اختيار طريقة دفع للمتابعة", variant: "destructive" });
                    return;
                  }
                  setConfirmOpen(true);
                }}
                disabled={ordering || !selectedPaymentMethod}
                className="w-full glow-red-intense font-display text-lg py-6 gradient-gaming"
                size="lg"
              >
                {ordering ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <>
                    <ShoppingCart className="h-5 w-5 ml-2" />
                    تأكيد الطلب — ${calculatedPrice.final}
                  </>
                )}
              </Button>

              {!user && (
                <p className="text-center text-xs text-muted-foreground">
                  بتأكيد الطلب، سيتم التواصل معك عبر بيانات التواصل المُدخلة لإتمام الدفع.
                </p>
              )}
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Navigation buttons */}
      {!orderComplete && (
        <div className="flex justify-center gap-3 mt-8 max-w-2xl mx-auto">
          {step > 0 && (
            <Button variant="outline" onClick={() => setStep(step - 1)} className="border-border/50">
              <ArrowRight className="h-4 w-4 ml-1" />
              رجوع
            </Button>
          )}
          {step < 3 && (
            <Button
              onClick={handleNext}
              disabled={!canNext()}
              className="glow-primary"
            >
              التالي
              <ArrowLeft className="h-4 w-4 mr-1" />
            </Button>
          )}
        </div>
      )}

      {/* Confirmation dialog */}
      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent className="glass-card border-primary/30">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-primary" />
              تأكيد الطلب النهائي
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3 text-right pt-2">
                <p className="text-sm">راجع تفاصيل طلبك قبل الإرسال:</p>
                <div className="rounded-lg bg-secondary/40 border border-border/30 p-3 space-y-1.5 text-sm">
                  <div className="flex justify-between"><span className="text-muted-foreground">اللعبة</span><span className="font-medium">{gameName}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">الخدمة</span><span className="font-medium">{selectedService?.name}</span></div>
                  {quantity > 1 && <div className="flex justify-between"><span className="text-muted-foreground">الكمية</span><span className="font-medium">{quantity}</span></div>}
                  <div className="flex justify-between pt-1.5 border-t border-border/30 font-bold">
                    <span>الإجمالي</span><span className="text-primary">${calculatedPrice.final}</span>
                  </div>
                </div>
                {!user && guestContact && (
                  <p className="text-xs text-muted-foreground">
                    سنتواصل معك عبر: <span className="text-foreground font-medium" dir="ltr">{guestContact}</span>
                  </p>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>مراجعة</AlertDialogCancel>
            <AlertDialogAction onClick={handleOrder} disabled={ordering} className="gradient-gaming">
              {ordering ? <Loader2 className="h-4 w-4 animate-spin" /> : "تأكيد وإرسال"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
};

export default GuestOrderSection;
