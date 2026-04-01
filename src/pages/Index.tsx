import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Zap, Shield, Clock, Trophy, Gamepad2, Star, ArrowLeft, CheckCircle, Users, MessageCircle, Menu, X, Coins, Gift, UserPlus } from "lucide-react";
import { getGameImage } from "@/lib/gameImages";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import xproLogo from "@/assets/xpro-logo.png";
import TestimonialsSection from "@/components/landing/TestimonialsSection";
import FAQSection from "@/components/landing/FAQSection";
import GuestOrderSection from "@/components/landing/GuestOrderSection";

const features = [
  { icon: Clock, title: "تنفيذ سريع", desc: "إنجاز الطلبات في أقل من 24 ساعة بأيدي خبراء محترفين" },
  { icon: Shield, title: "حماية كاملة", desc: "حسابك محمي بنسبة 100% مع ضمان استرجاع المبلغ" },
  { icon: Zap, title: "أفضل الأسعار", desc: "أسعار منافسة وعروض حصرية وكوبونات خصم مستمرة" },
  { icon: Trophy, title: "نسبة نجاح 99%", desc: "فريق محترف بخبرة عالية في جميع الألعاب المدعومة" },
  { icon: Gift, title: "مكافآت وهدايا", desc: "اكسب نقاط من كل طلب واستبدلها بخصومات وهدايا مجانية" },
  { icon: UserPlus, title: "نظام إحالة", desc: "شارك كود الإحالة واكسب عمولة من كل طلب يتم عبر رابطك" },
];

const steps = [
  { num: "1", icon: Gamepad2, title: "اختر لعبتك", desc: "تصفح قائمة الألعاب المدعومة" },
  { num: "2", icon: Star, title: "حدد الخدمة", desc: "تعزيز، شحن، تدريب، والمزيد" },
  { num: "3", icon: Coins, title: "ادفع واستلم", desc: "ادفع بطريقتك المفضلة واستلم!" },
];

const stats = [
  { value: "+5,000", label: "عميل سعيد", icon: Users },
  { value: "+12,000", label: "طلب مكتمل", icon: CheckCircle },
  { value: "99%", label: "نسبة نجاح", icon: Trophy },
  { value: "24/7", label: "دعم متواصل", icon: MessageCircle },
];

const fadeUp = {
  hidden: { opacity: 0, y: 30 },
  visible: (i: number) => ({
    opacity: 1, y: 0,
    transition: { delay: i * 0.1, duration: 0.5, ease: "easeOut" as const },
  }),
};

const Index = () => {
  const [games, setGames] = useState<any[]>([]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    supabase.from("games").select("name, description").eq("is_active", true).then(({ data }) => {
      setGames(data || []);
    });
  }, []);

  const gameNames = games.length > 0 ? games.map(g => g.name) : [
    "Brawl Stars", "Mobile Legends: Bang Bang", "Clash of Clans",
    "Clash Royale", "PUBG Mobile", "Squad Busters", "MO.CO",
  ];

  const scrollToOrder = () => {
    document.getElementById("order")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="min-h-screen bg-background circuit-pattern relative overflow-hidden" dir="rtl">
      {/* Ambient effects */}
      <div className="fixed top-0 left-1/2 -translate-x-1/2 h-[600px] w-[900px] rounded-full bg-primary/5 blur-[180px] pointer-events-none" />
      <div className="fixed bottom-0 right-0 h-[400px] w-[400px] rounded-full bg-primary/3 blur-[120px] pointer-events-none" />
      <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-primary/30 to-transparent" />

      {/* Navbar */}
      <nav className="relative z-20 flex items-center justify-between px-6 py-4 max-w-7xl mx-auto">
        <img src={xproLogo} alt="XproBOOST" className="h-12 w-auto" />
        <div className="hidden md:flex gap-2 items-center">
          <Button variant="ghost" size="sm" onClick={scrollToOrder} className="text-muted-foreground hover:text-foreground font-display">
            اطلب الآن
          </Button>
          <Button variant="ghost" size="sm" asChild className="text-muted-foreground hover:text-foreground">
            <a href="#features">المميزات</a>
          </Button>
          <Button variant="ghost" size="sm" asChild className="text-muted-foreground hover:text-foreground">
            <a href="https://t.me/XPROBOOSTBOT" target="_blank" rel="noopener">بوت تلجرام</a>
          </Button>
          <div className="h-5 w-px bg-border/50 mx-1" />
          <Button asChild variant="outline" size="sm" className="border-primary/30 hover:bg-primary/10 font-display">
            <Link to="/login">تسجيل الدخول</Link>
          </Button>
          <Button asChild size="sm" className="glow-primary font-display">
            <Link to="/login?tab=register">إنشاء حساب</Link>
          </Button>
        </div>
        <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setMobileMenuOpen(true)}>
          <Menu className="h-6 w-6" />
        </Button>
      </nav>

      {/* Mobile menu overlay */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm" onClick={() => setMobileMenuOpen(false)} />
            <motion.div initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ type: "spring", damping: 25, stiffness: 300 }} className="fixed inset-y-0 right-0 z-50 w-72 bg-card border-l border-border/30 flex flex-col p-6">
              <div className="flex items-center justify-between mb-8">
                <img src={xproLogo} alt="XproBOOST" className="h-10" />
                <Button variant="ghost" size="icon" onClick={() => setMobileMenuOpen(false)}>
                  <X className="h-5 w-5" />
                </Button>
              </div>
              <div className="flex flex-col gap-3">
                <Button variant="ghost" className="justify-start" onClick={() => { setMobileMenuOpen(false); scrollToOrder(); }}>
                  🛒 اطلب الآن
                </Button>
                <Button asChild variant="ghost" className="justify-start" onClick={() => setMobileMenuOpen(false)}>
                  <a href="#features">⭐ المميزات</a>
                </Button>
                <Button asChild variant="ghost" className="justify-start" onClick={() => setMobileMenuOpen(false)}>
                  <a href="https://t.me/XPROBOOSTBOT" target="_blank" rel="noopener">🤖 بوت تلجرام</a>
                </Button>
                <div className="my-2 border-t border-border/30" />
                <Button asChild variant="outline" className="border-primary/30 font-display" onClick={() => setMobileMenuOpen(false)}>
                  <Link to="/login">تسجيل الدخول</Link>
                </Button>
                <Button asChild className="glow-primary font-display" onClick={() => setMobileMenuOpen(false)}>
                  <Link to="/login?tab=register">إنشاء حساب</Link>
                </Button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Hero */}
      <section className="relative z-10 max-w-7xl mx-auto px-6 pt-12 pb-20 text-center">
        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.6 }}>
          <img src={xproLogo} alt="XproBOOST" className="h-24 md:h-36 w-auto mx-auto mb-6 drop-shadow-[0_0_40px_hsl(0_85%_50%/0.5)] animate-float" />
        </motion.div>
        <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, duration: 0.5 }} className="font-display text-4xl md:text-6xl lg:text-7xl font-bold mb-4 text-glow-strong leading-tight">
          تعزيز · شحن · <span className="text-primary">تدريب</span>
        </motion.h1>
        <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, duration: 0.5 }} className="text-base md:text-xl text-muted-foreground max-w-2xl mx-auto mb-8">
          أفضل منصة لتعزيز وشحن الألعاب في الشرق الأوسط. اطلب الآن بدون تسجيل — سريع، آمن، وموثوق.
        </motion.p>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4, duration: 0.5 }} className="flex flex-col sm:flex-row gap-3 justify-center">
          <Button size="lg" className="glow-red-intense font-display text-lg px-10 py-7 gradient-gaming" onClick={scrollToOrder}>
            اطلب الآن
            <ArrowLeft className="h-5 w-5 mr-2" />
          </Button>
          <Button size="lg" variant="outline" className="border-primary/30 hover:bg-primary/10 font-display text-lg px-10 py-7" asChild>
            <a href="https://t.me/XPROBOOSTBOT" target="_blank" rel="noopener">
              اطلب عبر تلجرام
            </a>
          </Button>
        </motion.div>
      </section>

      {/* Stats Bar */}
      <section className="relative z-10 max-w-6xl mx-auto px-6 -mt-4 mb-12">
        <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="glass-card rounded-2xl border-glow p-5 md:p-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {stats.map((s, i) => (
              <motion.div key={s.label} custom={i} initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} className="text-center">
                <s.icon className="h-5 w-5 text-primary mx-auto mb-1.5" />
                <div className="font-display text-xl md:text-3xl font-bold text-foreground">{s.value}</div>
                <div className="text-xs text-muted-foreground mt-0.5">{s.label}</div>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </section>

      {/* Games Showcase */}
      <section className="relative z-10 max-w-7xl mx-auto px-6 py-16">
        <motion.div initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} className="text-center mb-10">
          <h2 className="font-display text-3xl md:text-5xl font-bold mb-3">
            الألعاب <span className="text-primary text-glow">المدعومة</span>
          </h2>
          <p className="text-muted-foreground text-base max-w-xl mx-auto">
            تعزيز، شحن، وتدريب لأشهر الألعاب — اختر لعبتك وابدأ
          </p>
        </motion.div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {gameNames.map((game, i) => {
            const img = getGameImage(game);
            return (
              <motion.div
                key={game}
                custom={i}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
                variants={fadeUp}
                whileHover={{ y: -6, scale: 1.03, transition: { duration: 0.25 } }}
                onClick={scrollToOrder}
                className="group relative rounded-xl overflow-hidden border border-border/50 bg-card/60 backdrop-blur-sm cursor-pointer"
              >
                <div className="relative aspect-square bg-gradient-to-b from-primary/5 to-background/80 flex items-center justify-center p-5 overflow-hidden">
                  {img ? (
                    <img src={img} alt={game} className="h-20 w-20 md:h-28 md:w-28 object-contain drop-shadow-[0_0_20px_hsl(0_85%_50%/0.3)] transition-transform duration-300 group-hover:scale-110" />
                  ) : (
                    <Gamepad2 className="h-16 w-16 text-primary/30" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-primary/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                </div>
                <div className="p-3 text-center border-t border-border/30">
                  <h3 className="font-display font-bold text-foreground text-xs md:text-sm">{game}</h3>
                  <div className="flex items-center justify-center gap-1 mt-1.5">
                    <span className="inline-block h-1.5 w-1.5 rounded-full bg-green-500 animate-pulse" />
                    <span className="text-[10px] text-muted-foreground">متاح الآن</span>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* ===== ORDER SECTION ===== */}
      <GuestOrderSection />

      {/* Features */}
      <section id="features" className="relative z-10 max-w-7xl mx-auto px-6 py-16">
        <motion.h2 initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} className="font-display text-3xl md:text-5xl font-bold text-center mb-10">
          لماذا <span className="text-primary text-glow">XproBOOST</span>؟
        </motion.h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {features.map((f, i) => (
            <motion.div key={f.title} custom={i} initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} whileHover={{ y: -4, transition: { duration: 0.2 } }} className="glass-card rounded-xl p-5 text-center border-glow group cursor-default">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 group-hover:bg-primary/20 transition-colors">
                <f.icon className="h-6 w-6 text-primary" />
              </div>
              <h3 className="font-display text-lg font-bold mb-1.5">{f.title}</h3>
              <p className="text-muted-foreground text-sm">{f.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="relative z-10 max-w-5xl mx-auto px-6 py-16">
        <motion.h2 initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} className="font-display text-3xl md:text-5xl font-bold text-center mb-10">
          كيف <span className="text-primary text-glow">تطلب</span>؟
        </motion.h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {steps.map((s, i) => (
            <motion.div key={s.num} custom={i} initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} className="text-center relative">
              <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-primary/30 bg-primary/5 animate-glow-pulse">
                <span className="font-display text-2xl font-bold text-primary">{s.num}</span>
              </div>
              <s.icon className="h-5 w-5 text-primary mx-auto mb-2" />
              <h3 className="font-display text-lg font-bold mb-1">{s.title}</h3>
              <p className="text-muted-foreground text-sm">{s.desc}</p>
              {i < 2 && (
                <div className="hidden md:block absolute left-0 top-8 -translate-x-full">
                  <ArrowLeft className="h-5 w-5 text-primary/30" />
                </div>
              )}
            </motion.div>
          ))}
        </div>
      </section>

      {/* Testimonials */}
      <TestimonialsSection />

      {/* FAQ */}
      <FAQSection />

      {/* CTA */}
      <section className="relative z-10 max-w-4xl mx-auto px-6 py-16 text-center">
        <motion.div initial={{ opacity: 0, scale: 0.95 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }} className="glass-card rounded-2xl p-8 md:p-12 border-glow">
          <h2 className="font-display text-2xl md:text-4xl font-bold mb-3">
            جاهز تبدأ <span className="text-primary text-glow">رحلتك</span>؟
          </h2>
          <p className="text-muted-foreground mb-6 max-w-lg mx-auto text-sm md:text-base">
            انضم لآلاف اللاعبين. اطلب الآن مباشرة أو سجّل حساب لتتابع طلباتك وتكسب مكافآت.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Button size="lg" className="glow-red-intense font-display text-lg px-10 py-6 gradient-gaming" onClick={scrollToOrder}>
              اطلب الآن
              <ArrowLeft className="h-5 w-5 mr-2" />
            </Button>
            <Button size="lg" variant="outline" className="border-primary/30 hover:bg-primary/10 font-display text-lg px-10 py-6" asChild>
              <Link to="/login?tab=register">
                سجّل حساب مجاناً
              </Link>
            </Button>
          </div>
        </motion.div>
      </section>

      {/* Footer */}
      <footer className="relative z-10 border-t border-border/30 py-8">
        <div className="max-w-6xl mx-auto px-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
            <div>
              <img src={xproLogo} alt="XproBOOST" className="h-10 w-auto mb-3 opacity-70" />
              <p className="text-muted-foreground text-sm">أفضل منصة لتعزيز وشحن الألعاب في الشرق الأوسط. سريع، آمن، وموثوق.</p>
            </div>
            <div>
              <h4 className="font-display font-bold text-foreground mb-3">روابط سريعة</h4>
              <div className="flex flex-col gap-2 text-sm text-muted-foreground">
                <button onClick={scrollToOrder} className="hover:text-primary transition-colors text-right">اطلب الآن</button>
                <Link to="/login" className="hover:text-primary transition-colors">تسجيل الدخول</Link>
                <Link to="/login?tab=register" className="hover:text-primary transition-colors">إنشاء حساب</Link>
                <a href="https://t.me/XPROBOOSTBOT" target="_blank" rel="noopener" className="hover:text-primary transition-colors">بوت تلجرام</a>
              </div>
            </div>
            <div>
              <h4 className="font-display font-bold text-foreground mb-3">تواصل معنا</h4>
              <div className="flex flex-col gap-2 text-sm text-muted-foreground">
                <a href="https://t.me/XPROBOOSTBOT" target="_blank" rel="noopener" className="hover:text-primary transition-colors">📱 تلجرام</a>
                <span>📧 support@xproboost.com</span>
              </div>
            </div>
          </div>
          <div className="border-t border-border/20 pt-4 text-center">
            <p className="text-muted-foreground text-xs">© 2025 XproBOOST. جميع الحقوق محفوظة.</p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Index;
