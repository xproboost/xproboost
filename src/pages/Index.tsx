import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Zap, Shield, Clock, Trophy, Gamepad2, Star, ArrowLeft, CheckCircle } from "lucide-react";
import { getGameImage } from "@/lib/gameImages";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import xproLogo from "@/assets/xpro-logo.png";

const features = [
  { icon: Clock, title: "تعزيز سريع", desc: "تعزيز في أقل من 24 ساعة", color: "text-gaming-orange" },
  { icon: Shield, title: "حماية كاملة", desc: "حسابك محمي بنسبة 100%", color: "text-gaming-green" },
  { icon: Zap, title: "أفضل الأسعار", desc: "أسعار منافسة وعروض مستمرة", color: "text-primary" },
  { icon: Trophy, title: "نسبة نجاح 99%", desc: "فريق محترف بخبرة عالية", color: "text-yellow-400" },
];

const steps = [
  { num: "1", icon: Gamepad2, title: "اختر لعبتك", desc: "تصفح الألعاب المدعومة" },
  { num: "2", icon: Star, title: "حدد الرانك", desc: "اختر الرانك المطلوب" },
  { num: "3", icon: Zap, title: "ابدأ التعزيز", desc: "نبدأ فوراً!" },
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

  useEffect(() => {
    supabase.from("games").select("name").eq("is_active", true).then(({ data }) => {
      setGames(data || []);
    });
  }, []);

  const gameNames = games.length > 0 ? games.map(g => g.name) : [
    "PUBG Mobile", "Mobile Legends", "Brawl Stars",
    "Clash Royale", "Clash of Clans", "Squad Busters",
  ];

  return (
    <div className="min-h-screen bg-background circuit-pattern relative overflow-hidden" dir="rtl">
      {/* Ambient effects */}
      <div className="fixed top-0 left-1/2 -translate-x-1/2 h-[500px] w-[800px] rounded-full bg-primary/5 blur-[150px] pointer-events-none" />
      <div className="fixed bottom-0 right-0 h-[400px] w-[400px] rounded-full bg-primary/3 blur-[120px] pointer-events-none" />
      <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-primary/30 to-transparent" />

      {/* Navbar */}
      <nav className="relative z-20 flex items-center justify-between px-6 py-4 max-w-7xl mx-auto">
        <img src={xproLogo} alt="XproBOOST" className="h-12 w-auto" />
        <div className="flex gap-3">
          <Button variant="ghost" asChild className="text-muted-foreground hover:text-foreground">
            <a href="https://t.me/XproBOOST_Bot" target="_blank" rel="noopener">بوت تلجرام</a>
          </Button>
          <Button asChild variant="outline" className="border-primary/30 hover:bg-primary/10 font-display">
            <Link to="/login">تسجيل الدخول</Link>
          </Button>
          <Button asChild className="glow-primary font-display">
            <Link to="/login?tab=register">إنشاء حساب</Link>
          </Button>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative z-10 max-w-7xl mx-auto px-6 pt-12 pb-20 text-center">
        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.6 }}>
          <img src={xproLogo} alt="XproBOOST" className="h-28 md:h-36 w-auto mx-auto mb-8 drop-shadow-[0_0_40px_hsl(0_85%_50%/0.5)] animate-float" />
        </motion.div>
        <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, duration: 0.5 }} className="font-display text-5xl md:text-7xl font-bold mb-4 text-glow-strong">
          نرفع رانكك<br/><span className="text-primary">في وقت قياسي</span>
        </motion.h1>
        <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, duration: 0.5 }} className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto mb-8">
          أفضل خدمات تعزيز الألعاب مع فريق محترف. سريع، آمن، وموثوق.
        </motion.p>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4, duration: 0.5 }} className="flex flex-col sm:flex-row gap-4 justify-center">
          <Button size="lg" className="glow-red-intense font-display text-lg px-8 py-6 gradient-gaming" asChild>
            <Link to="/login?tab=register">
              ابدأ الآن
              <ArrowLeft className="h-5 w-5 mr-2" />
            </Link>
          </Button>
          <Button size="lg" variant="outline" className="border-primary/30 hover:bg-primary/10 font-display text-lg px-8 py-6" asChild>
            <a href="#features">تعرف علينا</a>
          </Button>
        </motion.div>

        {/* Games ribbon */}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6, duration: 0.5 }} className="mt-12 flex flex-wrap justify-center gap-3">
          {gameNames.map((game) => (
            <span key={game} className="flex items-center gap-2 px-4 py-2 rounded-full bg-secondary/60 border border-border/50 text-sm text-muted-foreground">
              {getGameImage(game) ? (
                <img src={getGameImage(game)!} alt={game} className="h-6 w-6 rounded object-contain" />
              ) : (
                <CheckCircle className="h-3.5 w-3.5 text-primary" />
              )}
              {game}
            </span>
          ))}
        </motion.div>
      </section>

      {/* Features */}
      <section id="features" className="relative z-10 max-w-7xl mx-auto px-6 py-20">
        <motion.h2 initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} className="font-display text-4xl md:text-5xl font-bold text-center mb-14">
          لماذا <span className="text-primary text-glow">XproBOOST</span>؟
        </motion.h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {features.map((f, i) => (
            <motion.div key={f.title} custom={i} initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} whileHover={{ y: -6, transition: { duration: 0.2 } }} className="glass-card rounded-xl p-6 text-center border-glow group cursor-default">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-primary/10 group-hover:bg-primary/20 transition-colors">
                <f.icon className={`h-7 w-7 ${f.color}`} />
              </div>
              <h3 className="font-display text-xl font-bold mb-2">{f.title}</h3>
              <p className="text-muted-foreground text-sm">{f.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="relative z-10 max-w-5xl mx-auto px-6 py-20">
        <motion.h2 initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} className="font-display text-4xl md:text-5xl font-bold text-center mb-14">
          كيف <span className="text-primary text-glow">تبدأ</span>؟
        </motion.h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {steps.map((s, i) => (
            <motion.div key={s.num} custom={i} initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} className="text-center relative">
              <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-2xl border-2 border-primary/30 bg-primary/5 animate-glow-pulse">
                <span className="font-display text-3xl font-bold text-primary">{s.num}</span>
              </div>
              <s.icon className="h-6 w-6 text-primary mx-auto mb-2" />
              <h3 className="font-display text-xl font-bold mb-1">{s.title}</h3>
              <p className="text-muted-foreground text-sm">{s.desc}</p>
              {i < 2 && (
                <div className="hidden md:block absolute left-0 top-10 -translate-x-full">
                  <ArrowLeft className="h-6 w-6 text-primary/30" />
                </div>
              )}
            </motion.div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="relative z-10 max-w-4xl mx-auto px-6 py-20 text-center">
        <motion.div initial={{ opacity: 0, scale: 0.95 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }} className="glass-card rounded-2xl p-10 md:p-14 border-glow">
          <h2 className="font-display text-3xl md:text-4xl font-bold mb-4">
            ابدأ رحلتك <span className="text-primary text-glow">للقمة</span>
          </h2>
          <p className="text-muted-foreground mb-8 max-w-lg mx-auto">
            انضم لآلاف اللاعبين الذين وصلوا للرانك الأعلى مع XproBOOST
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button size="lg" className="glow-red-intense font-display text-lg px-10 py-6 gradient-gaming" asChild>
              <Link to="/login?tab=register">
                سجّل الآن مجاناً
                <ArrowLeft className="h-5 w-5 mr-2" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" className="border-primary/30 hover:bg-primary/10 font-display text-lg px-10 py-6" asChild>
              <a href="https://t.me/xproboost_bot" target="_blank" rel="noopener">
                أو عبر تلجرام
              </a>
            </Button>
          </div>
        </motion.div>
      </section>

      {/* Footer */}
      <footer className="relative z-10 border-t border-border/30 py-8 text-center">
        <img src={xproLogo} alt="XproBOOST" className="h-10 w-auto mx-auto mb-3 opacity-60" />
        <p className="text-muted-foreground text-sm">© 2024 XproBOOST. جميع الحقوق محفوظة.</p>
      </footer>
    </div>
  );
};

export default Index;
