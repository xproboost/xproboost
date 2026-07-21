import { useEffect, useState, useMemo } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useCurrency } from "@/hooks/useCurrency";
import CurrencyToggle from "@/components/CurrencyToggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "@/hooks/use-toast";
import { motion, AnimatePresence } from "framer-motion";
import { getGameImage, getGameBanner, getGameBannerResponsive, getGameIconResponsive } from "@/lib/gameImages";
import {
  Gamepad2, Zap, ArrowRight, Loader2, CheckCircle, X,
  Ticket, LogIn, Info, CreditCard, Coins, Star, Package,
  ShoppingCart, Send, MessageCircle, ChevronLeft,
  Shield, Clock, Award, Users, Search, ChevronDown, Share2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import xproLogo from "@/assets/xpro-logo.png";
import RelatedGames from "@/components/landing/RelatedGames";

const serviceTypeIcons: Record<string, string> = {
  rank_boost: "🏆", trophy_push: "🏅", farming: "🌾", coaching: "🎓",
  challenge: "⚔️", placement: "📊", event: "🎉", top_up: "💎",
  level_boost: "⬆️", win_boost: "🏅", prestige: "👑",
};
const serviceTypeLabels: Record<string, string> = {
  rank_boost: "رفع رتبة", trophy_push: "دفع كؤوس", farming: "فارمنج",
  coaching: "تدريب", challenge: "تحديات", placement: "تصنيف",
  event: "أحداث", top_up: "شحن", level_boost: "رفع مستوى",
  win_boost: "فوز مضمون", prestige: "برستيج",
};

const BOT_USERNAME = "XPROBOOSTBOT";

const GameDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { format } = useCurrency();

  const [game, setGame] = useState<any>(null);
  const [services, setServices] = useState<any[]>([]);
  const [modifiers, setModifiers] = useState<any[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [ordering, setOrdering] = useState(false);
  const [orderComplete, setOrderComplete] = useState(false);

  // Order state
  const [selectedService, setSelectedService] = useState<any>(null);
  const [quantity, setQuantity] = useState(1);
  const [selectedModifiers, setSelectedModifiers] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [couponData, setCouponData] = useState<any>(null);
  const [couponError, setCouponError] = useState("");
  const [checkingCoupon, setCheckingCoupon] = useState(false);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<string | null>(null);
  const [guestName, setGuestName] = useState("");
  const [guestContact, setGuestContact] = useState("");
  const [serviceSearch, setServiceSearch] = useState("");

  useEffect(() => {
    if (!id) return;
    Promise.all([
      supabase.from("games").select("*").eq("id", id).single(),
      supabase.from("services").select("*").eq("game_id", id).eq("is_active", true).order("sort_order"),
      supabase.from("dynamic_modifiers").select("*").eq("is_active", true).order("sort_order"),
      supabase.from("payment_methods").select("*").eq("is_active", true).order("sort_order"),
    ]).then(([gameRes, servRes, modsRes, pmRes]) => {
      setGame(gameRes.data);
      setServices(servRes.data || []);
      setModifiers(modsRes.data || []);
      setPaymentMethods(pmRes.data || []);
      setLoading(false);
    });
  }, [id]);

  const groupedServices = useMemo(() => {
    const q = serviceSearch.trim().toLowerCase();
    const filtered = q
      ? services.filter(s => (s.name || "").toLowerCase().includes(q) || (s.description || "").toLowerCase().includes(q))
      : services;
    const groups: Record<string, any[]> = {};
    filtered.forEach(s => {
      const type = s.service_type || "other";
      if (!groups[type]) groups[type] = [];
      groups[type].push(s);
    });
    return groups;
  }, [services, serviceSearch]);

  const filteredCount = useMemo(
    () => Object.values(groupedServices).reduce((a, b) => a + b.length, 0),
    [groupedServices]
  );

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
    if (couponData) {
      if (!(couponData.min_order_amount > 0 && subtotalBeforeCoupon < couponData.min_order_amount)) {
        if (couponData.discount_type === "percentage") {
          couponDiscount = subtotalBeforeCoupon * (couponData.discount_value / 100);
          if (couponData.max_discount_amount && couponDiscount > couponData.max_discount_amount)
            couponDiscount = couponData.max_discount_amount;
        } else {
          couponDiscount = Math.min(couponData.discount_value, subtotalBeforeCoupon);
        }
      }
    }
    const final = Math.max(subtotalBeforeCoupon - couponDiscount, 5);
    const commission = final * ((selectedService.commission_rate || 15) / 100);
    const boosterProfit = final - commission;
    const r = (n: number) => Math.round(n * 100) / 100;
    return { base: r(base), modifierTotal: r(modifierTotal), couponDiscount: r(couponDiscount), subtotalBeforeCoupon: r(subtotalBeforeCoupon), final: r(final), commission: r(commission), boosterProfit: r(boosterProfit) };
  }, [selectedService, quantity, selectedModifiers, modifiers, couponData]);

  const applyCoupon = async () => {
    if (!couponCode.trim()) return;
    setCheckingCoupon(true); setCouponError(""); setCouponData(null);
    const { data, error } = await supabase.from("discount_coupons").select("*").eq("code", couponCode.toUpperCase().trim()).eq("is_active", true).single();
    if (error || !data) { setCouponError("كود غير صالح"); setCheckingCoupon(false); return; }
    if (data.expires_at && new Date(data.expires_at) < new Date()) { setCouponError("كوبون منتهي"); setCheckingCoupon(false); return; }
    if (data.max_uses !== null && data.used_count >= data.max_uses) { setCouponError("تم استنفاذ الاستخدامات"); setCheckingCoupon(false); return; }
    setCouponData(data); setCheckingCoupon(false);
  };

  const handleOrder = async () => {
    setOrdering(true);
    try {
      let botUserId: string;
      if (user) {
        const { data: existingBotUser } = await supabase.from("bot_users").select("id").eq("linked_auth_user_id", user.id).single();
        if (existingBotUser) { botUserId = existingBotUser.id; }
        else {
          const { data: webUser } = await supabase.from("bot_users").select("id").eq("username", `web_${user.id.slice(0, 8)}`).single();
          if (webUser) { botUserId = webUser.id; }
          else {
            const { data: newBotUser, error: botError } = await supabase.from("bot_users").insert({
              telegram_id: Math.floor(Math.random() * 9000000000) + 1000000000,
              username: `web_${user.id.slice(0, 8)}`,
              first_name: user.user_metadata?.display_name || user.email?.split("@")[0] || "Web User",
              linked_auth_user_id: user.id,
            }).select().single();
            if (botError) throw botError;
            botUserId = newBotUser.id;
          }
        }
      } else {
        const guestId = `guest_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        const { data: newBotUser, error: botError } = await supabase.from("bot_users").insert({
          telegram_id: Math.floor(Math.random() * 9000000000) + 1000000000,
          username: guestId, first_name: guestName || "ضيف", user_type: "client",
        }).select().single();
        if (botError) throw botError;
        botUserId = newBotUser.id;
      }

      let packageId: string;
      const { data: pkg } = await supabase.from("packages").select("id").eq("game_id", id!).limit(1).single();
      if (pkg) { packageId = pkg.id; }
      else {
        const { data: newPkg, error: pkgErr } = await supabase.from("packages").insert({ game_id: id!, name: selectedService.name, price: calculatedPrice.final }).select().single();
        if (pkgErr) throw pkgErr;
        packageId = newPkg.id;
      }

      const { error } = await supabase.from("orders").insert({
        bot_user_id: botUserId, package_id: packageId, service_id: selectedService.id,
        quantity, selected_modifiers: selectedModifiers, base_amount: calculatedPrice.base,
        final_price: calculatedPrice.final, commission_rate: selectedService.commission_rate || 15,
        commission_amount: calculatedPrice.commission, booster_profit: calculatedPrice.boosterProfit,
        notes: notes || null, status: "pending_payment",
        coupon_code: couponData?.code || null, coupon_discount: calculatedPrice.couponDiscount,
        payment_method_id: selectedPaymentMethod || null,
        guest_name: guestName || null, guest_contact: guestContact || null,
      });
      if (error) throw error;
      if (couponData) await supabase.from("discount_coupons").update({ used_count: couponData.used_count + 1 }).eq("id", couponData.id);
      setOrderComplete(true);
      toast({ title: "✅ تم إنشاء الطلب!", description: `${selectedService.name} - ${format(calculatedPrice.final)}` });
    } catch (error: any) {
      toast({ title: "خطأ", description: error.message, variant: "destructive" });
    } finally { setOrdering(false); }
  };

  if (loading) return (
    <div className="min-h-screen bg-background circuit-pattern flex items-center justify-center" dir="rtl">
      <Loader2 className="h-10 w-10 animate-spin text-primary" />
    </div>
  );

  if (!game) return (
    <div className="min-h-screen bg-background circuit-pattern flex flex-col items-center justify-center gap-4" dir="rtl">
      <p className="text-muted-foreground text-lg">اللعبة غير موجودة</p>
      <Button asChild><Link to="/">العودة للرئيسية</Link></Button>
    </div>
  );

  const gameImg = getGameImage(game.name);

  if (orderComplete) return (
    <div className="min-h-screen bg-background circuit-pattern" dir="rtl">
      <nav className="sticky top-0 z-20 border-b border-border/30 bg-background/90 backdrop-blur-lg">
        <div className="max-w-6xl mx-auto flex items-center justify-between px-4 py-3">
          <Link to="/" className="flex items-center gap-2"><img src={xproLogo} alt="XproBOOST" className="h-9" /></Link>
          <CurrencyToggle />
        </div>
      </nav>
      <div className="max-w-2xl mx-auto px-4 py-20">
        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="glass-card rounded-2xl border-glow p-10 text-center">
          <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-green-500/10 border-2 border-green-500/30">
            <CheckCircle className="h-10 w-10 text-green-500" />
          </div>
          <h3 className="font-display text-3xl font-bold mb-3">تم إنشاء طلبك بنجاح! 🎉</h3>
          <p className="text-muted-foreground mb-6">سيتم التواصل معك قريباً لتأكيد الدفع وبدء التنفيذ.</p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Button onClick={() => { setOrderComplete(false); setSelectedService(null); }} variant="outline" className="border-primary/30">طلب جديد</Button>
            <Button asChild className="glow-primary"><a href={`https://t.me/${BOT_USERNAME}`} target="_blank" rel="noopener noreferrer"><Send className="h-4 w-4 ml-2" />تابع عبر البوت</a></Button>
            {!user && <Button asChild variant="secondary"><Link to="/login?tab=register"><LogIn className="h-4 w-4 ml-2" />إنشاء حساب</Link></Button>}
          </div>
        </motion.div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background circuit-pattern" dir="rtl">
      {/* Navbar */}
      <nav className="sticky top-0 z-20 border-b border-border/30 bg-background/90 backdrop-blur-lg">
        <div className="max-w-6xl mx-auto flex items-center justify-between px-4 py-3">
          <Link to="/" className="flex items-center gap-2"><img src={xproLogo} alt="XproBOOST" className="h-9" /></Link>
          <div className="flex items-center gap-3">
            <CurrencyToggle />
            <Button
              size="sm"
              variant="outline"
              className="border-primary/30 gap-1"
              onClick={async () => {
                const url = window.location.href;
                const title = `${game?.name || "لعبة"} — XproBOOST`;
                if (navigator.share) {
                  try { await navigator.share({ title, url }); } catch {}
                } else {
                  await navigator.clipboard.writeText(url);
                  toast({ title: "تم نسخ الرابط ✓" });
                }
              }}
            >
              <Share2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">مشاركة</span>
            </Button>
            <Button asChild size="sm" variant="outline" className="border-primary/30 gap-1">
              <a href={`https://t.me/${BOT_USERNAME}`} target="_blank" rel="noopener noreferrer">
                <Send className="h-3.5 w-3.5" /> البوت
              </a>
            </Button>
            {user ? (
              <Button asChild size="sm" variant="ghost"><Link to="/client">لوحتي</Link></Button>
            ) : (
              <Button asChild size="sm" className="glow-primary"><Link to="/login">دخول</Link></Button>
            )}
          </div>
        </div>
      </nav>

      {/* Cinematic hero banner */}
      <div className="relative w-full overflow-hidden border-b border-border/30">
        {(() => {
          const banner = getGameBanner(game.name);
          const bannerR = getGameBannerResponsive(game.name);
          const iconR = getGameIconResponsive(game.name);
          return (
            <div className="relative h-[260px] sm:h-[340px] md:h-[420px]">
              {banner ? (
                <img
                  src={bannerR?.src || banner}
                  srcSet={bannerR?.srcSet}
                  sizes="100vw"
                  alt={game.name}
                  className="absolute inset-0 w-full h-full object-cover"
                  width={1280}
                  height={720}
                  {...({ fetchpriority: "high" } as any)}
                />
              ) : (
                <div className="absolute inset-0 bg-gradient-to-br from-primary/20 to-background" />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-background via-background/70 to-background/30" />
              <div className="absolute inset-0 bg-gradient-to-l from-background/80 via-transparent to-transparent" />

              <div className="relative z-10 max-w-6xl mx-auto h-full px-4 flex flex-col justify-end pb-6">
                <Button variant="ghost" size="sm" onClick={() => navigate("/")} className="self-start mb-auto mt-4 text-foreground/80 hover:text-foreground gap-1.5">
                  <ChevronLeft className="h-4 w-4" /> رجوع
                </Button>
                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="flex items-end gap-4">
                  {gameImg ? (
                    <img
                      src={iconR?.src || gameImg}
                      srcSet={iconR?.srcSet}
                      sizes="(min-width: 640px) 96px, 80px"
                      alt={game.name}
                      className="h-20 w-20 sm:h-24 sm:w-24 rounded-2xl object-contain bg-card/80 backdrop-blur-md p-2 border border-primary/30 shadow-2xl shrink-0"
                    />
                  ) : (
                    <div className="h-20 w-20 sm:h-24 sm:w-24 rounded-2xl bg-primary/20 backdrop-blur-md flex items-center justify-center border border-primary/30 shrink-0">
                      <Gamepad2 className="h-10 w-10 text-primary" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <h1 className="font-display text-3xl sm:text-4xl md:text-5xl font-bold mb-1.5 drop-shadow-2xl">{game.name}</h1>
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <Badge variant="outline" className="border-primary/50 bg-background/60 backdrop-blur-sm gap-1">
                        <Package className="h-3 w-3" /> {services.length} خدمة
                      </Badge>
                      <Badge variant="outline" className="border-emerald-500/40 bg-background/60 backdrop-blur-sm text-emerald-400 gap-1">
                        <Star className="h-3 w-3 fill-current" /> 4.9
                      </Badge>
                      <Badge variant="outline" className="border-amber-500/40 bg-background/60 backdrop-blur-sm text-amber-400 gap-1">
                        <Award className="h-3 w-3" /> أبطال محترفون
                      </Badge>
                    </div>
                  </div>
                </motion.div>
              </div>
            </div>
          );
        })()}
      </div>

      {/* Trust strip */}
      <div className="border-b border-border/30 bg-card/40 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-4 py-4 grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { icon: Shield, label: "ضمان كامل", desc: "حساب آمن 100%", color: "text-emerald-400" },
            { icon: Clock, label: "بدء سريع", desc: "خلال 15 دقيقة", color: "text-blue-400" },
            { icon: Users, label: "+5000 عميل", desc: "موثوق به", color: "text-amber-400" },
            { icon: MessageCircle, label: "دعم 24/7", desc: "متاح دائماً", color: "text-primary" },
          ].map((item, i) => (
            <motion.div key={i} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
              className="flex items-center gap-3 p-2 rounded-lg hover:bg-card/60 transition-colors">
              <div className={cn("h-10 w-10 rounded-xl bg-background/60 border border-border/40 flex items-center justify-center shrink-0", item.color)}>
                <item.icon className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-bold leading-tight">{item.label}</div>
                <div className="text-[10px] sm:text-xs text-muted-foreground truncate">{item.desc}</div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-6">
        {/* Login nudge */}
        {!user && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mb-6">
            <div className="flex items-center gap-3 p-3 rounded-xl bg-primary/5 border border-primary/20">
              <Info className="h-5 w-5 text-primary shrink-0" />
              <p className="text-sm text-muted-foreground flex-1">
                <span className="text-foreground font-medium">سجّل دخولك</span> لتتابع طلباتك وتحصل على خصومات حصرية
              </p>
              <Button asChild size="sm" variant="outline" className="border-primary/30 shrink-0">
                <Link to="/login"><LogIn className="h-3 w-3 ml-1" />دخول</Link>
              </Button>
            </div>
          </motion.div>
        )}

        {/* Service search */}
        {services.length > 4 && (
          <div className="relative mb-5">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={serviceSearch}
              onChange={e => setServiceSearch(e.target.value)}
              placeholder="ابحث في الخدمات..."
              className="pr-9 pl-3 h-10 bg-card/60 backdrop-blur-sm border-border/40"
            />
            {serviceSearch && (
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                {filteredCount} نتيجة
              </span>
            )}
          </div>
        )}


        <div className="grid lg:grid-cols-3 gap-6">
          {/* Services list */}
          <div className="lg:col-span-2 space-y-6">
            {Object.entries(groupedServices).map(([type, svcs]) => (
              <div key={type}>
                <h2 className="font-display text-lg font-bold mb-3 flex items-center gap-2">
                  <span className="text-xl">{serviceTypeIcons[type] || "⚡"}</span>
                  {serviceTypeLabels[type] || type}
                </h2>
                <div className="grid sm:grid-cols-2 gap-3">
                  {svcs.map((service: any) => {
                    const isSelected = selectedService?.id === service.id;
                    return (
                      <motion.div key={service.id} whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}>
                        <Card
                          className={cn(
                            "cursor-pointer transition-all border-2",
                            isSelected ? "border-primary bg-primary/5 shadow-[0_0_20px_hsl(var(--primary)/0.15)]" : "border-border/30 hover:border-primary/40"
                          )}
                          onClick={() => {
                            setSelectedService(service);
                            setQuantity(1);
                            setSelectedModifiers([]);
                            setCouponData(null); setCouponCode(""); setCouponError("");
                          }}
                        >
                          <CardContent className="p-4">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex-1">
                                <h3 className="font-display font-bold text-sm mb-1">{service.name}</h3>
                                {service.description && <p className="text-xs text-muted-foreground line-clamp-2">{service.description}</p>}
                              </div>
                              <div className="text-left shrink-0">
                                <div className="font-display font-bold text-primary text-lg">{format(service.base_price)}</div>
                                {service.pricing_type !== "fixed" && service.unit_label && (
                                  <span className="text-[10px] text-muted-foreground">/ {service.unit_label}</span>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-2 mt-2">
                              <Badge variant="outline" className="text-[10px] px-1.5 py-0.5 border-primary/20 text-primary">
                                {serviceTypeLabels[service.service_type] || service.service_type}
                              </Badge>
                              {isSelected && <Badge className="bg-primary/20 text-primary text-[10px] px-1.5 py-0.5">✓ محدد</Badge>}
                            </div>
                          </CardContent>
                        </Card>
                      </motion.div>
                    );
                  })}
                </div>
              </div>
            ))}

            {services.length === 0 && (
              <div className="text-center py-16 glass-card rounded-2xl">
                <Gamepad2 className="h-12 w-12 text-muted-foreground/30 mx-auto mb-3" />
                <p className="text-muted-foreground">لا توجد خدمات متاحة حالياً لهذه اللعبة</p>
              </div>
            )}
          </div>

          {/* Order sidebar */}
          <div className="lg:col-span-1">
            <div className="sticky top-20">
              <AnimatePresence mode="wait">
                {selectedService ? (
                  <motion.div key="order-form" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                    <Card className="glass-card border-glow">
                      <CardContent className="p-5 space-y-4">
                        <div className="flex items-center justify-between">
                          <h3 className="font-display font-bold text-lg">تفاصيل الطلب</h3>
                          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setSelectedService(null)}>
                            <X className="h-4 w-4" />
                          </Button>
                        </div>

                        <div className="p-3 rounded-lg bg-primary/5 border border-primary/20">
                          <p className="font-medium text-sm">{selectedService.name}</p>
                          <p className="text-xs text-muted-foreground">{game.name}</p>
                        </div>

                        {/* Quantity */}
                        {selectedService.pricing_type !== "fixed" && (
                          <div>
                            <label className="text-sm font-medium mb-2 block">
                              الكمية {selectedService.unit_label && `(${selectedService.unit_label})`}
                            </label>
                            <div className="flex items-center gap-3">
                              <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => setQuantity(Math.max(1, quantity - 1))}>-</Button>
                              <Input type="number" value={quantity} onChange={e => setQuantity(Math.max(1, Number(e.target.value)))}
                                className="text-center w-20 h-8" min={1} />
                              <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => setQuantity(quantity + 1)}>+</Button>
                            </div>
                            {selectedService.pricing_type === "range" && (
                              <Slider value={[quantity]} onValueChange={([v]) => setQuantity(v)}
                                min={1} max={selectedService.max_price ? Math.ceil(selectedService.max_price / selectedService.base_price) : 100}
                                step={1} className="mt-3" />
                            )}
                          </div>
                        )}

                        {/* Modifiers */}
                        {modifiers.length > 0 && (
                          <div>
                            <label className="text-sm font-medium mb-2 block">إضافات</label>
                            <div className="space-y-2">
                              {modifiers.map(mod => (
                                <label key={mod.id} className="flex items-center gap-2 cursor-pointer text-sm">
                                  <Checkbox
                                    checked={selectedModifiers.includes(mod.id)}
                                    onCheckedChange={(checked) => {
                                      setSelectedModifiers(prev => checked ? [...prev, mod.id] : prev.filter(id => id !== mod.id));
                                    }}
                                  />
                                  <span className="flex-1">{mod.name_ar || mod.name}</span>
                                  <span className="text-primary text-xs">+{mod.percentage_increase}%</span>
                                </label>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Coupon */}
                        <div>
                          <label className="text-sm font-medium mb-2 block">كوبون خصم</label>
                          {couponData ? (
                            <div className="flex items-center gap-2 p-2 rounded-lg bg-green-500/10 border border-green-500/20">
                              <Ticket className="h-4 w-4 text-green-500" />
                              <span className="text-sm text-green-400 flex-1">{couponData.code} — خصم {format(calculatedPrice.couponDiscount)}</span>
                              <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => { setCouponData(null); setCouponCode(""); }}>
                                <X className="h-3 w-3" />
                              </Button>
                            </div>
                          ) : (
                            <div className="flex gap-2">
                              <Input placeholder="ادخل الكود" value={couponCode} onChange={e => setCouponCode(e.target.value)} className="h-9 text-sm" />
                              <Button size="sm" variant="outline" onClick={applyCoupon} disabled={checkingCoupon} className="h-9 border-primary/30">
                                {checkingCoupon ? <Loader2 className="h-3 w-3 animate-spin" /> : "تطبيق"}
                              </Button>
                            </div>
                          )}
                          {couponError && <p className="text-xs text-destructive mt-1">{couponError}</p>}
                        </div>

                        {/* Notes */}
                        <div>
                          <label className="text-sm font-medium mb-2 block">ملاحظات (اختياري)</label>
                          <Textarea value={notes} onChange={e => setNotes(e.target.value)} placeholder="بيانات الحساب أو تعليمات خاصة..." rows={2} className="text-sm" />
                        </div>

                        {/* Guest info */}
                        {!user && (
                          <div className="space-y-2">
                            <Input placeholder="اسمك (اختياري)" value={guestName} onChange={e => setGuestName(e.target.value)} className="h-9 text-sm" />
                            <Input placeholder="رقم التواصل أو تلجرام (اختياري)" value={guestContact} onChange={e => setGuestContact(e.target.value)} className="h-9 text-sm" />
                          </div>
                        )}

                        {/* Payment method */}
                        {paymentMethods.length > 0 && (
                          <div>
                            <label className="text-sm font-medium mb-2 block">طريقة الدفع</label>
                            <div className="grid grid-cols-2 gap-2">
                              {paymentMethods.map(pm => (
                                <button key={pm.id}
                                  onClick={() => setSelectedPaymentMethod(pm.id)}
                                  className={cn(
                                    "p-2 rounded-lg border text-xs text-center transition-all",
                                    selectedPaymentMethod === pm.id ? "border-primary bg-primary/10 text-primary" : "border-border/30 hover:border-primary/30"
                                  )}>
                                  <span className="block text-lg mb-0.5">{pm.icon || "💳"}</span>
                                  {pm.name_ar}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Price summary */}
                        <div className="p-3 rounded-lg bg-card border border-border/30 space-y-1.5">
                          <div className="flex justify-between text-sm">
                            <span className="text-muted-foreground">السعر الأساسي</span>
                            <span>{format(calculatedPrice.base)}</span>
                          </div>
                          {calculatedPrice.modifierTotal > 0 && (
                            <div className="flex justify-between text-sm">
                              <span className="text-muted-foreground">الإضافات</span>
                              <span className="text-yellow-400">+{format(calculatedPrice.modifierTotal)}</span>
                            </div>
                          )}
                          {calculatedPrice.couponDiscount > 0 && (
                            <div className="flex justify-between text-sm">
                              <span className="text-muted-foreground">الخصم</span>
                              <span className="text-green-400">-{format(calculatedPrice.couponDiscount)}</span>
                            </div>
                          )}
                          <div className="border-t border-border/30 pt-1.5 flex justify-between font-bold">
                            <span>الإجمالي</span>
                            <span className="text-primary text-lg">{format(calculatedPrice.final)}</span>
                          </div>
                        </div>

                        <Button className="w-full glow-primary font-display" size="lg" onClick={handleOrder} disabled={ordering}>
                          {ordering ? <Loader2 className="h-4 w-4 animate-spin ml-2" /> : <ShoppingCart className="h-4 w-4 ml-2" />}
                          تأكيد الطلب
                        </Button>
                      </CardContent>
                    </Card>
                  </motion.div>
                ) : (
                  <motion.div key="prompt" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                    <Card className="glass-card">
                      <CardContent className="p-6 text-center">
                        <Zap className="h-10 w-10 text-primary/30 mx-auto mb-3" />
                        <h3 className="font-display font-bold mb-2">اختر خدمة للطلب</h3>
                        <p className="text-muted-foreground text-sm mb-4">اضغط على أي خدمة من القائمة لبدء الطلب</p>
                        <div className="border-t border-border/30 pt-4 mt-4">
                          <p className="text-xs text-muted-foreground mb-2">أو اطلب عبر البوت مباشرة</p>
                          <Button asChild variant="outline" size="sm" className="border-primary/30 gap-1.5">
                            <a href={`https://t.me/${BOT_USERNAME}`} target="_blank" rel="noopener noreferrer">
                              <Send className="h-3.5 w-3.5" /> فتح البوت
                            </a>
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* FAQ section */}
        <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="mt-12">
          <div className="text-center mb-6">
            <h2 className="font-display text-2xl md:text-3xl font-bold mb-2">
              أسئلة <span className="text-primary text-glow">شائعة</span>
            </h2>
            <p className="text-muted-foreground text-sm">كل ما تريد معرفته قبل الطلب</p>
          </div>
          <Card className="glass-card border-border/30">
            <CardContent className="p-2 sm:p-4">
              <Accordion type="single" collapsible className="w-full">
                {[
                  { q: `هل حسابي آمن أثناء تنفيذ خدمات ${game.name}؟`, a: "نعم، نستخدم VPN مخصص لبلدك ومعززين موثوقين فقط، مع ضمان كامل ضد الحظر. كل حساب مرتبط بمعزز واحد فقط ويُسجّل كل دخول/خروج." },
                  { q: "كم يستغرق بدء التنفيذ؟", a: "أغلب الطلبات تبدأ خلال 15 دقيقة من تأكيد الدفع. الطلبات الكبيرة قد تأخذ حتى ساعة لاختيار المعزز الأنسب." },
                  { q: "ما طرق الدفع المتاحة؟", a: "نقبل فودافون كاش، إنستاباي، USDT، Visa/MasterCard، ومحفظتك الداخلية في الموقع." },
                  { q: "هل يمكنني متابعة تقدم الطلب؟", a: "بكل تأكيد. ستحصل على رابط دردشة مباشرة مع المعزز، إشعارات لحظية، وصور إثبات لكل مرحلة." },
                  { q: "ماذا لو لم أرضَ عن الخدمة؟", a: "لديك ضمان استرداد كامل خلال 24 ساعة إذا لم يبدأ التنفيذ، أو حل النزاع عبر فريق الدعم في أي وقت." },
                ].map((item, i) => (
                  <AccordionItem key={i} value={`item-${i}`} className="border-border/30">
                    <AccordionTrigger className="text-sm sm:text-base font-medium hover:text-primary text-right">
                      {item.q}
                    </AccordionTrigger>
                    <AccordionContent className="text-sm text-muted-foreground leading-relaxed">
                      {item.a}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </CardContent>
          </Card>
        </motion.div>

        {/* Related games */}
        <RelatedGames currentGameId={game.id} />
      </div>
    </div>

  );
};

export default GameDetail;
