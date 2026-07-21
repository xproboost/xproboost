import { motion, useScroll, useTransform } from "framer-motion";
import { ArrowLeft, Shield, Zap, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import HeroGamesMosaic from "./HeroGamesMosaic";
import heroBg from "@/assets/sections/hero-bg.jpg";

interface HeroSectionProps {
  onScrollToOrder: () => void;
}

const HeroSection = ({ onScrollToOrder }: HeroSectionProps) => {
  const { scrollY } = useScroll();
  const bgY = useTransform(scrollY, [0, 600], [0, 120]);
  const bgOpacity = useTransform(scrollY, [0, 500], [0.18, 0.04]);

  return (
  <section className="relative z-10 overflow-hidden">
    {/* Parallax cinematic background */}
    <motion.div
      aria-hidden
      style={{ y: bgY, opacity: bgOpacity }}
      className="pointer-events-none absolute inset-0 -z-10"
    >
      <img src={heroBg} alt="" className="w-full h-full object-cover" loading="eager" {...({ fetchpriority: "high" } as any)} />
      <div className="absolute inset-0 bg-gradient-to-b from-background/60 via-background/85 to-background" />
    </motion.div>

    {/* Ambient background — red halos + dot grid */}
    <div className="pointer-events-none absolute inset-0 -z-0">
      <div className="absolute -top-32 -left-32 w-[40rem] h-[40rem] bg-primary/10 blur-[140px] rounded-full" />
      <div className="absolute -bottom-40 -right-32 w-[28rem] h-[28rem] bg-primary/5 blur-[120px] rounded-full" />
      <div
        className="absolute inset-0 opacity-[0.04]"
        style={{
          backgroundImage: "radial-gradient(circle, hsl(var(--foreground)) 1px, transparent 1px)",
          backgroundSize: "40px 40px",
        }}
      />
    </div>

    <div className="relative max-w-7xl mx-auto px-4 sm:px-6 pt-8 pb-16 md:pt-20 md:pb-28">
      <div className="grid lg:grid-cols-2 gap-10 lg:gap-14 items-center">
        {/* Text side (right in RTL) */}
        <div className="order-2 lg:order-1 space-y-6 sm:space-y-8 text-center md:text-right">
          {/* Live status pill */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1, duration: 0.5 }}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 border border-primary/25 text-primary"
          >
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-primary shadow-[0_0_8px_hsl(var(--primary))]" />
            </span>
            <span className="text-[11px] sm:text-xs font-display font-bold">متاح الآن — خدمة 24/7</span>
          </motion.div>

          {/* Headline */}
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.55 }}
            className="font-display text-3xl sm:text-5xl lg:text-6xl xl:text-7xl font-bold leading-[1.15] tracking-tight"
          >
            عزّز{" "}
            <span className="text-primary drop-shadow-[0_0_18px_hsl(var(--primary)/0.5)]">
              مستواك
            </span>
            <br />
            في ألعابك المفضلة
          </motion.h1>

          {/* Subheadline */}
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.5 }}
            className="text-sm sm:text-base lg:text-lg text-muted-foreground max-w-xl mx-auto md:mx-0 leading-relaxed"
          >
            أفضل منصة لتعزيز وشحن الألعاب في الشرق الأوسط. اطلب الآن بدون تسجيل
            — سريع، آمن، وموثوق.
          </motion.p>

          {/* CTAs */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4, duration: 0.5 }}
            className="flex flex-col sm:flex-row gap-3 justify-center md:justify-start pt-2"
          >
            <Button
              size="lg"
              onClick={onScrollToOrder}
              className="group font-display font-bold text-base sm:text-lg px-8 py-6 sm:px-10 sm:py-7 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 shadow-[0_15px_40px_-10px_hsl(var(--primary)/0.55)] transition-all active:scale-95"
            >
              اطلب الآن
              <ArrowLeft className="h-5 w-5 mr-2 transition-transform group-hover:-translate-x-1" />
            </Button>
            <Button
              size="lg"
              variant="outline"
              asChild
              className="font-display font-bold text-base sm:text-lg px-8 py-6 sm:px-10 sm:py-7 rounded-xl bg-white/5 border-white/10 hover:bg-white/10 hover:border-white/20 backdrop-blur-sm transition-all active:scale-95"
            >
              <a href="https://t.me/XPROBOOSTBOT" target="_blank" rel="noopener">
                اطلب عبر تلجرام
              </a>
            </Button>
          </motion.div>

          {/* Trust row */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.55, duration: 0.5 }}
            className="flex flex-wrap items-center justify-center md:justify-start gap-5 sm:gap-7 pt-6 border-t border-white/5"
          >
            <TrustItem
              icon={<Star className="h-5 w-5 fill-current" />}
              tone="text-yellow-500 bg-yellow-500/10"
              label="تقييم العملاء"
              value="4.9/5"
            />
            <TrustItem
              icon={<Shield className="h-5 w-5" />}
              tone="text-green-500 bg-green-500/10"
              label="حماية كاملة"
              value="100%"
            />
            <TrustItem
              icon={<Zap className="h-5 w-5" />}
              tone="text-primary bg-primary/10"
              label="التنفيذ"
              value="فوري"
            />
          </motion.div>
        </div>

        {/* Visual side (left in RTL) */}
        <motion.div
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.7, ease: "easeOut" }}
          className="order-1 lg:order-2 px-2 sm:px-4"
        >
          <HeroGamesMosaic
            onClick={() =>
              document
                .getElementById("games-showcase")
                ?.scrollIntoView({ behavior: "smooth" })
            }
          />
        </motion.div>
      </div>
    </div>
  </section>
  );
};

const TrustItem = ({
  icon,
  tone,
  label,
  value,
}: {
  icon: React.ReactNode;
  tone: string;
  label: string;
  value: string;
}) => (
  <div className="flex items-center gap-2.5">
    <div className={`p-2 rounded-lg ${tone}`}>{icon}</div>
    <div className="flex flex-col leading-tight text-right">
      <span className="text-[10px] sm:text-xs text-muted-foreground">{label}</span>
      <span className="font-display font-bold text-sm sm:text-base text-foreground">{value}</span>
    </div>
  </div>
);

export default HeroSection;
