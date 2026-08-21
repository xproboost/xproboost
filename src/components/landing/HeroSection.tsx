import { motion } from "framer-motion";
import { ArrowLeft, ShieldCheck, Zap, Star, Headphones, Send } from "lucide-react";
import { getGameIconResponsive } from "@/lib/gameImages";
import heroBg from "@/assets/sections/hero-bg.jpg";

interface HeroSectionProps {
  onScrollToOrder: () => void;
}

const FEATURED_GAMES = [
  "PUBG Mobile",
  "Free Fire",
  "Clash of Clans",
  "Brawl Stars",
  "Mobile Legends: Bang Bang",
  "Clash Royale",
];

const tile = (delay: number) => ({
  initial: { opacity: 0, y: 24 },
  animate: { opacity: 1, y: 0 },
  transition: { delay, duration: 0.5, ease: [0.22, 1, 0.36, 1] as const },
});

const HeroSection = ({ onScrollToOrder }: HeroSectionProps) => {
  const scrollToGames = () =>
    document.getElementById("games-showcase")?.scrollIntoView({ behavior: "smooth" });

  return (
    <section className="relative z-10 px-3 sm:px-6 pt-4 pb-10 md:pt-8 md:pb-16">
      <div className="max-w-7xl mx-auto grid grid-cols-2 md:grid-cols-12 gap-3 sm:gap-4 auto-rows-[minmax(110px,auto)]">
        {/* Main hero tile */}
        <motion.div
          {...tile(0.05)}
          className="bento col-span-2 md:col-span-8 md:row-span-4 relative overflow-hidden p-6 sm:p-10 md:p-12 flex flex-col justify-end group min-h-[380px] md:min-h-[440px]"
        >
          <img
            src={heroBg}
            alt=""
            aria-hidden
            loading="eager"
            {...({ fetchpriority: "high" } as any)}
            className="absolute inset-0 h-full w-full object-cover opacity-25 transition-transform duration-[1.4s] group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-card via-card/85 to-card/40" />
          <div className="absolute -top-24 -left-24 h-96 w-96 rounded-full bg-accent/25 blur-[120px] transition-opacity duration-700 group-hover:opacity-80" />

          <div className="relative z-10">
            <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-accent/10 border border-accent/30 text-primary text-xs sm:text-sm font-display font-bold mb-5">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
              </span>
              المنصة رقم #1 في الشرق الأوسط — متاح 24/7
            </span>

            <h1 className="font-display text-4xl sm:text-6xl md:text-7xl font-black text-foreground leading-[1.1] mb-5">
              ارتقِ بمستواك
              <br />
              <span className="bg-gradient-to-l from-primary to-accent bg-clip-text text-transparent">
                في ثوانٍ.
              </span>
            </h1>

            <p className="text-muted-foreground text-base sm:text-lg md:text-xl max-w-xl leading-relaxed">
              خدمات تعزيز وشحن احترافية لجميع ألعابك المفضلة — أمان تام، سرعة فائقة،
              ودعم فني على مدار الساعة. بدون تسجيل.
            </p>

            <div className="mt-7 flex flex-wrap gap-3">
              <button
                onClick={onScrollToOrder}
                className="group/btn inline-flex items-center gap-2 px-8 py-4 rounded-2xl bg-primary text-primary-foreground font-display font-bold text-base transition-all hover:bg-accent active:scale-95 shadow-[0_18px_45px_-18px_hsl(var(--primary)/0.7)]"
              >
                اطلب الآن
                <ArrowLeft className="h-5 w-5 transition-transform group-hover/btn:-translate-x-1" />
              </button>
              <a
                href="https://t.me/XPROBOOSTBOT"
                target="_blank"
                rel="noopener"
                className="inline-flex items-center gap-2 px-7 py-4 rounded-2xl bg-foreground/5 border border-foreground/10 text-foreground font-display font-bold text-base transition-all hover:bg-foreground/10 active:scale-95"
              >
                <Send className="h-4 w-4" />
                اطلب عبر تلجرام
              </a>
            </div>
          </div>
        </motion.div>

        {/* Stats tile — gradient */}
        <motion.div
          {...tile(0.12)}
          className="bento col-span-2 md:col-span-4 md:row-span-2 gradient-red border-transparent p-6 sm:p-8 flex flex-col justify-between relative overflow-hidden"
        >
          <Zap className="absolute top-4 left-4 h-24 w-24 text-primary-foreground/15" />
          <div className="relative z-10">
            <div className="font-display text-4xl sm:text-5xl font-black text-primary-foreground mb-1">
              12,000+
            </div>
            <div className="text-primary-foreground/90 font-bold">طلب مكتمل بنجاح</div>
          </div>
          <div className="relative z-10 mt-4 flex items-center gap-3">
            <div className="flex flex-row-reverse">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className="h-9 w-9 -mr-3 rounded-full border-2 border-primary-foreground/25 bg-card"
                />
              ))}
            </div>
            <span className="text-xs font-bold text-primary-foreground/90">+5,000 عميل سعيد</span>
          </div>
        </motion.div>

        {/* Supported games tile */}
        <motion.div
          {...tile(0.18)}
          className="bento bento-hover col-span-2 md:col-span-4 md:row-span-2 p-5 sm:p-6 flex flex-col justify-center gap-4"
        >
          <div className="flex items-center justify-between px-1">
            <span className="font-display font-bold text-foreground">الألعاب المدعومة</span>
            <button
              onClick={scrollToGames}
              className="text-primary text-[11px] font-display font-bold uppercase tracking-widest hover:underline"
            >
              مشاهدة الكل
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
            {FEATURED_GAMES.map((name) => {
              const icon = getGameIconResponsive(name);
              return (
                <button
                  key={name}
                  onClick={scrollToGames}
                  aria-label={name}
                  className="group aspect-square overflow-hidden rounded-2xl border border-foreground/5 bg-foreground/5 hover:border-primary/50 transition-colors"
                >
                  {icon ? (
                    <img
                      src={icon.src}
                      srcSet={icon.srcSet}
                      sizes="96px"
                      alt={name}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
                    />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center text-[10px] text-muted-foreground px-1 text-center">
                      {name}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </motion.div>

        {/* Protection tile */}
        <motion.div
          {...tile(0.24)}
          className="bento bento-hover col-span-1 md:col-span-3 md:row-span-2 p-5 sm:p-8 flex flex-col items-center justify-center text-center group"
        >
          <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-foreground/5 group-hover:bg-primary/10 transition-colors">
            <ShieldCheck className="h-7 w-7 text-primary" />
          </div>
          <h3 className="font-display font-bold text-foreground text-base sm:text-lg mb-1">
            حماية كاملة 100%
          </h3>
          <p className="text-muted-foreground text-xs sm:text-sm">أنظمة تشفير و VPN متطورة</p>
        </motion.div>

        {/* CTA tile */}
        <motion.div
          {...tile(0.3)}
          className="bento col-span-2 md:col-span-6 md:row-span-2 p-6 sm:p-8 flex flex-col justify-center"
        >
          <h3 className="font-display font-bold text-foreground text-xl sm:text-2xl mb-2">
            جاهز للانطلاق؟
          </h3>
          <p className="text-muted-foreground text-sm mb-5 max-w-md">
            اختر لعبتك وابدأ رحلة الصعود اليوم مع أفضل المعززين المحترفين — تسليم فوري ومتابعة مباشرة.
          </p>
          <div className="flex flex-col sm:flex-row gap-3">
            <button
              onClick={onScrollToOrder}
              className="flex-1 py-4 rounded-2xl bg-foreground text-background font-display font-black text-base sm:text-lg transition-all hover:bg-primary hover:text-primary-foreground active:scale-95"
            >
              ابدأ الطلب الآن
            </button>
            <div className="flex items-center justify-center gap-2 px-5 py-4 rounded-2xl border border-foreground/10">
              <Star className="h-4 w-4 fill-current text-yellow-500" />
              <span className="font-display font-bold text-foreground text-sm">4.9/5</span>
              <span className="text-muted-foreground text-xs">تقييم العملاء</span>
            </div>
          </div>
        </motion.div>

        {/* Support tile */}
        <motion.div
          {...tile(0.36)}
          className="bento bento-hover col-span-1 md:col-span-3 md:row-span-2 gradient-dark p-5 sm:p-8 flex flex-col items-center justify-center gap-1.5 text-center"
        >
          <Headphones className="h-6 w-6 text-primary mb-1" />
          <div className="font-display text-3xl sm:text-4xl font-black text-primary tracking-tight">
            24/7
          </div>
          <div className="text-muted-foreground text-sm font-medium">دعم مباشر</div>
        </motion.div>
      </div>
    </section>
  );
};

export default HeroSection;
