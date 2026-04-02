import { motion } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import xproLogo from "@/assets/xpro-logo.png";

interface HeroSectionProps {
  onScrollToOrder: () => void;
}

const HeroSection = ({ onScrollToOrder }: HeroSectionProps) => (
  <section className="relative z-10 max-w-7xl mx-auto px-6 pt-8 pb-16 md:pt-16 md:pb-24">
    <div className="grid md:grid-cols-2 gap-8 items-center">
      {/* Text side */}
      <div className="text-center md:text-right order-2 md:order-1">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1, duration: 0.5 }}
          className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 border border-primary/20 mb-6"
        >
          <span className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
          <span className="text-xs font-medium text-primary">متاح الآن — خدمة 24/7</span>
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.5 }}
          className="font-display text-4xl md:text-5xl lg:text-6xl font-bold mb-4 text-glow-strong leading-tight"
        >
          تعزيز · شحن ·{" "}
          <span className="text-primary">تدريب</span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.5 }}
          className="text-base md:text-lg text-muted-foreground max-w-lg mx-auto md:mx-0 mb-8"
        >
          أفضل منصة لتعزيز وشحن الألعاب في الشرق الأوسط. اطلب الآن بدون
          تسجيل دخول — سريع، آمن، وموثوق.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4, duration: 0.5 }}
          className="flex flex-col sm:flex-row gap-3 justify-center md:justify-start"
        >
          <Button
            size="lg"
            className="glow-red-intense font-display text-lg px-10 py-7 gradient-gaming"
            onClick={onScrollToOrder}
          >
            اطلب الآن
            <ArrowLeft className="h-5 w-5 mr-2" />
          </Button>
          <Button
            size="lg"
            variant="outline"
            className="border-primary/30 hover:bg-primary/10 font-display text-lg px-10 py-7"
            asChild
          >
            <a
              href="https://t.me/XPROBOOSTBOT"
              target="_blank"
              rel="noopener"
            >
              اطلب عبر تلجرام
            </a>
          </Button>
        </motion.div>

        {/* Trust badges row */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.6, duration: 0.5 }}
          className="flex flex-wrap items-center gap-4 mt-8 justify-center md:justify-start"
        >
          {[
            { emoji: "🔒", text: "حماية 100%" },
            { emoji: "⚡", text: "تنفيذ فوري" },
            { emoji: "💰", text: "ضمان استرجاع" },
          ].map((b) => (
            <div
              key={b.text}
              className="flex items-center gap-1.5 text-xs text-muted-foreground"
            >
              <span>{b.emoji}</span>
              <span>{b.text}</span>
            </div>
          ))}
        </motion.div>
      </div>

      {/* Logo / visual side */}
      <motion.div
        initial={{ opacity: 0, scale: 0.85 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.7, ease: "easeOut" }}
        className="flex items-center justify-center order-1 md:order-2"
      >
        <div className="relative">
          <div className="absolute inset-0 rounded-full bg-primary/20 blur-[80px] scale-150" />
          <img
            src={xproLogo}
            alt="XproBOOST"
            className="relative h-40 md:h-56 lg:h-64 w-auto drop-shadow-[0_0_60px_hsl(0_85%_50%/0.6)] animate-float"
          />
        </div>
      </motion.div>
    </div>
  </section>
);

export default HeroSection;
