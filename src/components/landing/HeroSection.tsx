import { motion } from "framer-motion";
import { ArrowLeft, ShieldCheck, Zap, Headphones, Send, Sparkles, Gamepad2, CheckCircle2, ChevronDown } from "lucide-react";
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
    <section className="relative isolate overflow-hidden px-4 pb-14 pt-8 sm:px-6 sm:pb-20 sm:pt-12 lg:pt-16">
      <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden="true">
        <div className="absolute -right-40 top-10 h-96 w-96 rounded-full bg-primary/15 blur-[130px]" />
        <div className="absolute -left-32 bottom-0 h-80 w-80 rounded-full bg-accent/10 blur-[120px]" />
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/30 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-background to-transparent" />
      </div>

      <div className="mx-auto grid max-w-7xl items-center gap-9 lg:grid-cols-[1.02fr_0.98fr] lg:gap-14">
        <div className="relative z-10 order-2 text-center lg:order-1 lg:text-right">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="mb-5 inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-4 py-2 text-xs font-bold text-primary sm:text-sm"
          >
            <Sparkles className="h-4 w-4" />
            XproBOOST — خدمات الألعاب في مكان واحد
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.06, duration: 0.55 }}
            className="mx-auto mb-5 max-w-3xl font-display text-[2.55rem] font-black leading-[1.18] tracking-tight text-foreground sm:text-5xl md:text-6xl lg:mx-0 lg:text-[4.4rem]"
          >
            ارتقِ بتجربتك
            <br />
            <span className="bg-gradient-to-l from-primary via-primary to-accent bg-clip-text text-transparent">
              داخل اللعبة.
            </span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.13, duration: 0.55 }}
            className="mx-auto mb-7 max-w-xl text-sm leading-8 text-muted-foreground sm:text-base lg:mx-0 lg:text-lg"
          >
            استعرض الألعاب والخدمات المتاحة، قارن التفاصيل والأسعار، ثم أرسل طلبك وتابع حالته من حسابك — كل ذلك من منصة واحدة.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.5 }}
            className="mb-7 flex flex-col justify-center gap-3 sm:flex-row lg:justify-start"
          >
            <button
              onClick={onScrollToOrder}
              className="group inline-flex min-h-14 items-center justify-center gap-3 rounded-2xl bg-primary px-8 py-4 font-display text-base font-black text-primary-foreground shadow-[0_18px_55px_-20px_hsl(var(--primary)/0.8)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_24px_65px_-18px_hsl(var(--primary)/0.65)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 active:scale-[0.98]"
            >
              ابدأ طلبك
              <ArrowLeft className="h-5 w-5 transition-transform group-hover:-translate-x-1" />
            </button>
            <button
              onClick={scrollToGames}
              className="inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl border border-border/70 bg-card/70 px-7 py-4 font-display text-sm font-bold text-foreground backdrop-blur transition hover:border-primary/40 hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              استكشف الألعاب
              <ChevronDown className="h-4 w-4 text-primary" />
            </button>
            <a
              href="https://t.me/XPROBOOSTBOT"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl border border-border/70 px-6 py-4 text-sm font-bold text-muted-foreground transition hover:border-primary/40 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Send className="h-4 w-4 text-primary" />
              Telegram
            </a>
          </motion.div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.28, duration: 0.55 }}
            className="flex flex-wrap items-center justify-center gap-x-5 gap-y-3 text-xs font-semibold text-muted-foreground lg:justify-start sm:text-sm"
          >
            <span className="inline-flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-primary" /> تفاصيل واضحة قبل الطلب</span>
            <span className="inline-flex items-center gap-2"><Zap className="h-4 w-4 text-primary" /> خطوات طلب مبسطة</span>
            <span className="inline-flex items-center gap-2"><Headphones className="h-4 w-4 text-primary" /> قنوات مساعدة متاحة</span>
          </motion.div>

          <motion.dl
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.34, duration: 0.5 }}
            className="mx-auto mt-8 grid max-w-xl grid-cols-2 gap-3 lg:mx-0"
            aria-label="إحصاءات الكتالوج النشط"
          >
            <div className="rounded-2xl border border-border/70 bg-card/65 px-4 py-3 text-center backdrop-blur-sm sm:text-right">
              <dt className="text-xs font-semibold text-muted-foreground">ألعاب مفعّلة</dt>
              <dd className="mt-1 font-display text-2xl font-black text-foreground tabular-nums">{gameNames.length}</dd>
            </div>
            <div className="rounded-2xl border border-border/70 bg-card/65 px-4 py-3 text-center backdrop-blur-sm sm:text-right">
              <dt className="text-xs font-semibold text-muted-foreground">خدمات مفعّلة</dt>
              <dd className="mt-1 font-display text-2xl font-black text-foreground tabular-nums">{activeServiceCount ?? "—"}</dd>
            </div>
          </motion.dl>
        </div>

        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 18 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ delay: 0.1, duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          className="relative order-1 mx-auto w-full max-w-[620px] lg:order-2"
        >
          <div className="absolute -inset-5 rounded-[2.5rem] bg-primary/15 blur-3xl" aria-hidden="true" />
          <div className="relative min-h-[350px] overflow-hidden rounded-[1.75rem] border border-white/10 bg-card shadow-[0_35px_100px_-35px_rgba(0,0,0,0.75)] sm:min-h-[470px] sm:rounded-[2.5rem]">
            <img
              src={heroBg}
              alt=""
              aria-hidden="true"
              loading="eager"
              fetchPriority="high"
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover opacity-65"
            />
            <div className="absolute inset-0 bg-gradient-to-br from-background/20 via-background/45 to-background/95" />
            <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-primary/10" aria-hidden="true" />
            <div className="absolute -left-20 top-12 h-56 w-56 rounded-full bg-primary/25 blur-[90px]" aria-hidden="true" />

            <div className="absolute inset-x-5 top-5 flex items-center justify-between gap-2 sm:inset-x-7 sm:top-7">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/35 px-3 py-2 text-[10px] font-bold text-white backdrop-blur-md sm:text-xs">
                <Sparkles className="h-3.5 w-3.5 text-primary" /> كتالوج الألعاب
              </span>
              <span className="rounded-full border border-white/15 bg-black/35 px-3 py-2 text-[10px] font-bold text-white/85 backdrop-blur-md sm:text-xs">
                الألعاب النشطة فقط
              </span>
            </div>

            <div className="absolute inset-x-5 bottom-5 sm:inset-x-7 sm:bottom-7">
              <div className="mb-4 flex items-end justify-between gap-3">
                <div>
                  <p className="mb-1 text-xs font-bold text-primary sm:text-sm">اكتشف ما هو متاح الآن</p>
                  <h2 className="font-display text-2xl font-black text-white sm:text-4xl">اختر لعبتك</h2>
                </div>
                <div className="mb-1 hidden rounded-2xl border border-white/15 bg-black/30 p-3 text-white/90 backdrop-blur-md sm:block">
                  <Gamepad2 className="h-7 w-7" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3">
                {featuredGames.map((name) => {
                  const icon = getGameIconResponsive(name);
                  return (
                    <button
                      key={name}
                      onClick={scrollToGames}
                      aria-label={`استعرض خدمات ${name}`}
                      className="group flex min-w-0 items-center gap-2 rounded-xl border border-white/10 bg-black/35 p-2 text-right backdrop-blur-md transition hover:-translate-y-1 hover:border-primary/60 hover:bg-black/55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:gap-3 sm:rounded-2xl sm:p-3"
                    >
                      {icon ? (
                        <img src={icon.src} srcSet={icon.srcSet} sizes="48px" alt="" loading="lazy" decoding="async"
                          className="h-9 w-9 shrink-0 rounded-lg object-cover sm:h-11 sm:w-11 sm:rounded-xl" />
                      ) : (
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-white"><Gamepad2 className="h-4 w-4" /></span>
                      )}
                      <span className="min-w-0 truncate text-[10px] font-bold text-white/90 sm:text-xs">{name}</span>
                    </button>
                  );
                })}
                {featuredGames.length === 0 && (
                  <p className="col-span-2 rounded-xl border border-white/10 bg-black/30 px-3 py-5 text-center text-xs leading-6 text-white/75 sm:col-span-3">
                    لا توجد ألعاب معروضة حاليًا. يمكنك العودة لاحقًا أو التواصل عبر قنوات المساعدة.
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="absolute -right-2 top-1/2 hidden -translate-y-1/2 rounded-2xl border border-white/10 bg-card/90 p-4 shadow-2xl backdrop-blur-xl sm:-right-5 sm:block">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/15 text-primary"><CheckCircle2 className="h-5 w-5" /></span>
              <div>
                <p className="text-xs font-black text-foreground">رحلة طلب واضحة</p>
                <p className="mt-1 text-[10px] text-muted-foreground">من الاختيار إلى المتابعة</p>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};

export default HeroSection;
