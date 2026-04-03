import { motion } from "framer-motion";
import { ArrowLeft, Sparkles, Shield, Zap, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import xproLogo from "@/assets/xpro-logo.png";

interface HeroSectionProps {
  onScrollToOrder: () => void;
}

const HeroSection = ({ onScrollToOrder }: HeroSectionProps) => (
  <section className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-12 md:pt-20 md:pb-28">
    <div className="grid md:grid-cols-2 gap-6 md:gap-12 items-center">
      {/* Text side */}
      <div className="text-center md:text-right order-2 md:order-1">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1, duration: 0.6 }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 mb-5"
        >
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-green-500" />
          </span>
          <span className="text-xs font-bold text-primary font-display">متاح الآن — خدمة 24/7</span>
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.6 }}
          className="font-display text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-bold mb-4 leading-tight"
        >
          <span className="text-primary text-glow-strong">عزّز</span> مستواك
          <br className="hidden sm:block" />
          في <span className="bg-gradient-to-l from-primary via-primary to-accent bg-clip-text text-transparent">ألعابك المفضلة</span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.6 }}
          className="text-sm sm:text-base md:text-lg text-muted-foreground max-w-lg mx-auto md:mx-0 mb-6 leading-relaxed"
        >
          أفضل منصة لتعزيز وشحن الألعاب في الشرق الأوسط. اطلب الآن بدون
          تسجيل — سريع، آمن، وموثوق.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4, duration: 0.6 }}
          className="flex flex-col sm:flex-row gap-3 justify-center md:justify-start"
        >
          <Button
            size="lg"
            className="glow-red-intense font-display text-base sm:text-lg px-8 py-6 sm:px-10 sm:py-7 gradient-gaming group"
            onClick={onScrollToOrder}
          >
            <Sparkles className="h-5 w-5 ml-2 group-hover:animate-spin" />
            اطلب الآن
            <ArrowLeft className="h-5 w-5 mr-2 group-hover:-translate-x-1 transition-transform" />
          </Button>
          <Button
            size="lg"
            variant="outline"
            className="border-primary/30 hover:bg-primary/10 font-display text-base sm:text-lg px-8 py-6 sm:px-10 sm:py-7"
            asChild
          >
            <a href="https://t.me/XPROBOOSTBOT" target="_blank" rel="noopener">
              اطلب عبر تلجرام
            </a>
          </Button>
        </motion.div>

        {/* Trust badges */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.6, duration: 0.5 }}
          className="flex flex-wrap items-center gap-3 sm:gap-5 mt-6 sm:mt-8 justify-center md:justify-start"
        >
          {[
            { icon: Shield, text: "حماية 100%", color: "text-green-500" },
            { icon: Zap, text: "تنفيذ فوري", color: "text-yellow-500" },
            { icon: Star, text: "تقييم 4.9/5", color: "text-primary" },
          ].map((b) => (
            <div key={b.text} className="flex items-center gap-1.5 glass-card rounded-full px-3 py-1.5">
              <b.icon className={`h-3.5 w-3.5 ${b.color}`} />
              <span className="text-[11px] sm:text-xs font-medium text-foreground">{b.text}</span>
            </div>
          ))}
        </motion.div>
      </div>

      {/* Logo / visual side */}
      <motion.div
        initial={{ opacity: 0, scale: 0.85 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.8, ease: "easeOut" }}
        className="flex items-center justify-center order-1 md:order-2"
      >
        <div className="relative">
          <div className="absolute inset-0 rounded-full bg-primary/20 blur-[80px] scale-150" />
          {/* Orbit ring */}
          <div className="absolute inset-[-20%] border border-primary/10 rounded-full animate-spin" style={{ animationDuration: "20s" }} />
          <div className="absolute inset-[-35%] border border-primary/5 rounded-full animate-spin" style={{ animationDuration: "30s", animationDirection: "reverse" }} />
          <img
            src={xproLogo}
            alt="XproBOOST"
            className="relative h-32 sm:h-40 md:h-56 lg:h-64 w-auto drop-shadow-[0_0_60px_hsl(0_85%_50%/0.6)]"
            loading="eager"
          />
        </div>
      </motion.div>
    </div>
  </section>
);

export default HeroSection;
