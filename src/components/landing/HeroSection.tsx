import { motion } from "framer-motion";
import { ArrowLeft, ShieldCheck, Zap, Headphones, Send, Sparkles, Gamepad2, CheckCircle2 } from "lucide-react";
import { getGameIconResponsive } from "@/lib/gameImages";
import heroBg from "@/assets/sections/hero-bg.jpg";

interface HeroSectionProps {
  gameNames: string[];
  onScrollToOrder: () => void;
}

const HeroSection = ({ gameNames, onScrollToOrder }: HeroSectionProps) => {
  const featuredGames = gameNames.slice(0, 6);
  const scrollToGames = () =>
    document.getElementById("games-showcase")?.scrollIntoView({ behavior: "smooth" });

  return (
    <section className="relative isolate overflow-hidden px-4 pb-16 pt-10 sm:px-6 sm:pt-16 md:pb-24">
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -right-40 top-10 h-96 w-96 rounded-full bg-primary/15 blur-[130px]" />
        <div className="absolute -left-32 bottom-0 h-80 w-80 rounded-full bg-accent/10 blur-[120px]" />
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/30 to-transparent" />
      </div>

      <div className="mx-auto grid max-w-7xl items-center gap-10 lg:grid-cols-[1.02fr_0.98fr] lg:gap-14">
        {/* Brand message and conversion */}
        <div className="relative z-10 order-2 text-center lg:order-1 lg:text-right">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55 }}
            className="mb-6 inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-4 py-2 text-xs font-bold text-primary sm:text-sm"
          >
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-50" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-primary" />
            </span>
            منصة خدمات الألعاب — جاهز تبدأ؟
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.08, duration: 0.6 }}
            className="mx-auto mb-6 max-w-3xl font-display text-4xl font-black leading-[1.2] tracking-tight text-foreground sm:text-5xl md:text-6xl lg:mx-0 lg:text-7xl"
          >
            لعبتك تستحق
            <br />
            <span className="bg-gradient-to-l from-primary via-primary to-accent bg-clip-text text-transparent">
              مستوى أعلى.
            </span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.16, duration: 0.6 }}
            className="mx-auto mb-8 max-w-xl text-base leading-8 text-muted-foreground sm:text-lg lg:mx-0"
          >
            تعزيز رتب، شحن، تدريب وخدمات ألعاب متنوعة — اختر لعبتك، حدّد الخدمة المناسبة،
            وتابع طلبك من مكان واحد، وراجع قنوات المساعدة المتاحة عند الحاجة.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.22, duration: 0.55 }}
            className="mb-8 flex flex-col justify-center gap-3 sm:flex-row lg:justify-start"
          >
            <button
              onClick={onScrollToOrder}
              className="group inline-flex min-h-14 items-center justify-center gap-3 rounded-2xl bg-primary px-8 py-4 font-display text-base font-black text-primary-foreground shadow-[0_18px_55px_-20px_hsl(var(--primary)/0.8)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_24px_65px_-18px_hsl(var(--primary)/0.65)] active:scale-[0.98]"
            >
              ابدأ طلبك الآن
              <ArrowLeft className="h-5 w-5 transition-transform group-hover:-translate-x-1" />
            </button>
            <a
              href="https://t.me/XPROBOOSTBOT"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl border border-border/70 bg-card/70 px-7 py-4 font-display text-sm font-bold text-foreground backdrop-blur transition hover:border-primary/40 hover:bg-card"
            >
              <Send className="h-4 w-4 text-primary" />
              اطلب عبر Telegram
            </a>
          </motion.div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3, duration: 0.6 }}
            className="flex flex-wrap items-center justify-center gap-x-5 gap-y-3 text-xs font-semibold text-muted-foreground lg:justify-start sm:text-sm"
          >
            <span className="inline-flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-primary" /> متابعة واضحة للطلب</span>
            <span className="inline-flex items-center gap-2"><Zap className="h-4 w-4 text-primary" /> خطوات طلب سهلة</span>
            <span className="inline-flex items-center gap-2"><Headphones className="h-4 w-4 text-primary" /> دعم ومساعدة</span>
          </motion.div>
        </div>

        {/* Distinctive game-focused visual */}
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 18 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ delay: 0.12, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="relative order-1 mx-auto w-full max-w-[620px] lg:order-2"
        >
          <div className="absolute -inset-5 rounded-[2.5rem] bg-primary/15 blur-3xl" />
          <div className="relative min-h-[360px] overflow-hidden rounded-[2rem] border border-white/10 bg-card shadow-[0_35px_100px_-35px_rgba(0,0,0,0.75)] sm:min-h-[470px] sm:rounded-[2.5rem]">
            <img src={heroBg} alt="" aria-hidden="true" loading="eager" fetchPriority="high"
              className="absolute inset-0 h-full w-full object-cover opacity-65" />
            <div className="absolute inset-0 bg-gradient-to-br from-background/20 via-background/45 to-background/95" />
            <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-primary/10" />
            <div className="absolute -left-20 top-12 h-56 w-56 rounded-full bg-primary/25 blur-[90px]" />

            <div className="absolute inset-x-5 top-5 flex items-center justify-between sm:inset-x-7 sm:top-7">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/35 px-3 py-2 text-[10px] font-bold text-white backdrop-blur-md sm:text-xs">
                <Sparkles className="h-3.5 w-3.5 text-primary" /> اكتشف خدمات الألعاب
              </span>
              <span className="rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-2 text-[10px] font-bold text-emerald-300 backdrop-blur-md sm:text-xs">
                <span className="ml-1.5 inline-block h-1.5 w-1.5 rounded-full bg-emerald-400" />
                ابدأ في أي وقت
              </span>
            </div>

            <div className="absolute inset-x-5 bottom-5 sm:inset-x-7 sm:bottom-7">
              <div className="mb-4 flex items-end justify-between gap-3">
                <div>
                  <p className="mb-1 text-xs font-bold text-primary sm:text-sm">كل لعبتك في مكان واحد</p>
                  <h2 className="font-display text-2xl font-black text-white sm:text-4xl">اختر ساحة لعبك</h2>
                </div>
                <div className="mb-1 hidden rounded-2xl border border-white/15 bg-black/30 p-3 text-white/90 backdrop-blur-md sm:block">
                  <Gamepad2 className="h-7 w-7" />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 sm:gap-3">
                {featuredGames.map((name) => {
                  const icon = getGameIconResponsive(name);
                  return (
                    <button
                      key={name}
                      onClick={scrollToGames}
                      aria-label={`استعرض خدمات ${name}`}
                      className="group flex min-w-0 items-center gap-2 rounded-xl border border-white/10 bg-black/35 p-2 text-right backdrop-blur-md transition hover:-translate-y-1 hover:border-primary/60 hover:bg-black/55 sm:gap-3 sm:rounded-2xl sm:p-3"
                    >
                      {icon ? (
                        <img src={icon.src} srcSet={icon.srcSet} sizes="48px" alt="" loading="lazy"
                          className="h-9 w-9 shrink-0 rounded-lg object-cover sm:h-11 sm:w-11 sm:rounded-xl" />
                      ) : (
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-white"><Gamepad2 className="h-4 w-4" /></span>
                      )}
                      <span className="min-w-0 truncate text-[9px] font-bold text-white/90 sm:text-xs">{name}</span>
                    </button>
                  );
                })}
                {featuredGames.length === 0 && (
                  <p className="col-span-3 rounded-xl border border-white/10 bg-black/30 px-3 py-4 text-center text-xs text-white/75">
                    استعرض كتالوج الألعاب المتاحة بالأسفل
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="absolute -right-2 top-1/2 hidden -translate-y-1/2 rounded-2xl border border-white/10 bg-card/90 p-4 shadow-2xl backdrop-blur-xl sm:-right-5 sm:block">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/15 text-primary"><CheckCircle2 className="h-5 w-5" /></span>
              <div>
                <p className="text-xs font-black text-foreground">تجربة منظمة</p>
                <p className="mt-1 text-[10px] text-muted-foreground">من الاختيار حتى المتابعة</p>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};

export default HeroSection;
