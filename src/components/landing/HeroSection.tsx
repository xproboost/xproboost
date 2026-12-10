import { motion } from "framer-motion";
import {
  ArrowLeft, ShieldCheck, Zap, Headphones, Send, Sparkles, Gamepad2,
  CheckCircle2, ChevronDown, ArrowUpLeft, CircleDot, Crosshair,
} from "lucide-react";
import { getGameIconResponsive } from "@/lib/gameImages";
import heroBg from "@/assets/sections/hero-bg.jpg";

interface HeroSectionProps {
  gameNames: string[];
  activeServiceCount: number | null;
  onScrollToOrder: () => void;
}

const HeroSection = ({ gameNames, activeServiceCount, onScrollToOrder }: HeroSectionProps) => {
  const featuredGames = gameNames.slice(0, 6);
  const scrollToGames = () =>
    document.getElementById("games-showcase")?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <section className="xpro-hero relative isolate overflow-hidden px-4 pb-20 pt-8 sm:px-6 sm:pb-24 sm:pt-12 lg:pt-16">
      <div className="xpro-hero-orbit xpro-hero-orbit--one" aria-hidden="true" />
      <div className="xpro-hero-orbit xpro-hero-orbit--two" aria-hidden="true" />
      <div className="xpro-hero-grid" aria-hidden="true" />
      <div className="xpro-hero-scanline" aria-hidden="true" />

      <div className="relative z-10 mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-[1.02fr_.98fr] lg:gap-14">
        <div className="order-2 text-center lg:order-1 lg:text-right">
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="xpro-eyebrow mx-auto mb-6 lg:mx-0">
            <span className="xpro-eyebrow-dot"><CircleDot className="h-3.5 w-3.5" /></span>
            <span>منصة واحدة. عالم كامل من الخدمات.</span>
            <span className="xpro-eyebrow-tag">XPRO / BOOST</span>
          </motion.div>

          <motion.h1 initial={{ opacity: 0, y: 22 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.06, duration: 0.6 }} className="xpro-hero-title mx-auto mb-6 max-w-3xl lg:mx-0">
            العب بمستواك.
            <br />
            <span>واترك الترقية علينا.</span>
          </motion.h1>

          <motion.p initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.13, duration: 0.55 }} className="mx-auto mb-8 max-w-xl text-sm leading-8 text-muted-foreground sm:text-base lg:mx-0 lg:text-lg">
            اكتشف خدمات الألعاب المتاحة، قارن التفاصيل والأسعار، واطلب بسهولة مع إمكانية متابعة حالة طلبك من مكان واحد.
          </motion.p>

          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, duration: 0.5 }} className="mb-8 flex flex-col justify-center gap-3 sm:flex-row lg:justify-start">
            <button onClick={onScrollToOrder} className="xpro-primary-cta group">
              ابدأ طلبك الآن
              <ArrowLeft className="h-5 w-5 transition-transform group-hover:-translate-x-1" />
            </button>
            <button onClick={scrollToGames} className="xpro-secondary-cta">
              استكشف الألعاب
              <ChevronDown className="h-4 w-4" />
            </button>
          </motion.div>

          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.28, duration: 0.55 }} className="mb-8 flex flex-wrap items-center justify-center gap-x-5 gap-y-3 text-xs font-semibold text-muted-foreground lg:justify-start sm:text-sm">
            <span className="inline-flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-primary" /> تفاصيل واضحة قبل الطلب</span>
            <span className="inline-flex items-center gap-2"><Zap className="h-4 w-4 text-primary" /> خطوات طلب بسيطة</span>
            <span className="inline-flex items-center gap-2"><Headphones className="h-4 w-4 text-primary" /> قنوات مساعدة</span>
          </motion.div>

          <motion.dl initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.34, duration: 0.5 }} className="xpro-hero-stats mx-auto max-w-xl lg:mx-0" aria-label="إحصاءات الكتالوج النشط">
            <div><dt>ألعاب متاحة</dt><dd>{gameNames.length.toLocaleString("ar-EG")}</dd></div>
            <div><dt>خدمات مفعّلة</dt><dd>{activeServiceCount === null ? "—" : activeServiceCount.toLocaleString("ar-EG")}</dd></div>
            <div className="xpro-hero-stat-note"><dt>كتالوج متجدد</dt><dd><span className="xpro-live-dot" /> حسب التوفر الحالي</dd></div>
          </motion.dl>
        </div>

        <motion.div initial={{ opacity: 0, scale: 0.94, y: 22 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ delay: 0.1, duration: 0.75, ease: [0.22, 1, 0.36, 1] }} className="xpro-hero-stage relative order-1 mx-auto w-full max-w-[650px] lg:order-2">
          <div className="xpro-hero-visual-glow" aria-hidden="true" />
          <div className="xpro-stage-orbit xpro-stage-orbit--outer" aria-hidden="true" />
          <div className="xpro-stage-orbit xpro-stage-orbit--inner" aria-hidden="true" />

          <div className="xpro-hero-console">
            <img src={heroBg} alt="" aria-hidden="true" fetchPriority="high" decoding="async" className="xpro-hero-console-bg" />
            <div className="xpro-hero-console-overlay" />
            <div className="xpro-console-noise" aria-hidden="true" />
            <div className="relative z-10 flex h-full min-h-[390px] flex-col p-4 sm:min-h-[530px] sm:p-7">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="xpro-console-mark"><Gamepad2 className="h-4 w-4" /></span>
                  <div><p className="text-xs font-black tracking-wide text-white">XPRO BOOST</p><p className="text-[10px] tracking-[.2em] text-white/50">GAMING SERVICES HUB</p></div>
                </div>
                <span className="xpro-console-status"><span className="xpro-live-dot" /> الكتالوج النشط</span>
              </div>

              <div className="mt-auto">
                <div className="mb-4 flex items-end justify-between gap-3">
                  <div><p className="mb-2 text-xs font-bold text-primary sm:text-sm">اكتشف الخدمات المناسبة لك</p><h2 className="font-display text-3xl font-black text-white sm:text-5xl">اختر ساحة اللعب</h2></div>
                  <div className="hidden rounded-2xl border border-white/15 bg-black/30 p-3 text-white/90 backdrop-blur-md sm:block"><Crosshair className="h-7 w-7" /></div>
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3">
                  {featuredGames.map((name) => {
                    const icon = getGameIconResponsive(name);
                    return (
                      <button key={name} onClick={scrollToGames} aria-label={`استعرض خدمات ${name}`} className="xpro-game-tile group">
                        {icon ? <img src={icon.src} srcSet={icon.srcSet} sizes="48px" alt="" loading="lazy" decoding="async" /> : <span className="xpro-game-fallback"><Gamepad2 className="h-4 w-4" /></span>}
                        <span className="min-w-0 flex-1 truncate">{name}</span>
                        <ArrowUpLeft className="xpro-game-arrow h-3.5 w-3.5" />
                      </button>
                    );
                  })}
                  {featuredGames.length === 0 && <p className="col-span-2 rounded-xl border border-white/10 bg-black/30 px-3 py-5 text-center text-xs leading-6 text-white/75 sm:col-span-3">لا توجد ألعاب معروضة حاليًا. يمكنك العودة لاحقًا أو التواصل عبر قنوات المساعدة.</p>}
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-4 text-[10px] text-white/55 sm:text-xs">
                  <span>اختياراتك تبدأ من الكتالوج الفعلي</span>
                  <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-primary" /> تفاصيل قبل التأكيد</span>
                </div>
              </div>
            </div>
          </div>

          <motion.div animate={{ y: [0, -9, 0], rotate: [0, 1.5, 0] }} transition={{ duration: 5.5, repeat: Infinity, ease: "easeInOut" }} className="xpro-floating-note hidden sm:flex">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/15 text-primary"><ShieldCheck className="h-5 w-5" /></span>
            <div><p className="text-xs font-black text-foreground">تجربة منظمة</p><p className="mt-1 text-[10px] text-muted-foreground">من اختيار الخدمة إلى متابعة الطلب</p></div>
          </motion.div>
          <a href="https://t.me/XPROBOOSTBOT" target="_blank" rel="noopener noreferrer" className="xpro-hero-telegram"><Send className="h-4 w-4" /> افتح بوت Telegram</a>
          <div className="xpro-stage-caption" aria-hidden="true"><span>01 / DISCOVER</span><span>BUILT FOR YOUR NEXT LEVEL</span></div>
        </motion.div>
      </div>
    </section>
  );
};

export default HeroSection;
