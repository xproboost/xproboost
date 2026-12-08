import { motion } from "framer-motion";
import { ArrowLeft, Sparkles, MessageCircle } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import ctaHero from "@/assets/sections/cta-hero.jpg";

interface CTASectionProps {
  onScrollToOrder: () => void;
}

const CTASection = ({ onScrollToOrder }: CTASectionProps) => (
  <section className="relative z-10 mx-auto max-w-5xl px-4 py-16 text-center sm:px-6">
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      className="relative overflow-hidden rounded-3xl border border-primary/25 p-6 shadow-[0_30px_100px_-35px_hsl(var(--primary)/0.45)] sm:p-10 md:p-14"
    >
      <img src={ctaHero} alt="" aria-hidden="true" loading="lazy" decoding="async" width={1920} height={1080} className="absolute inset-0 h-full w-full object-cover opacity-35" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-background/95 via-background/85 to-background/95" />
      <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-primary/20 blur-[90px]" />
      <div className="relative">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-primary/25 bg-primary/10">
          <Sparkles className="h-7 w-7 text-primary" />
        </div>
        <p className="mb-3 text-xs font-bold tracking-[0.2em] text-primary">XPROBOOST • LEVEL UP</p>
        <h2 className="mb-4 font-display text-3xl font-black leading-tight sm:text-4xl md:text-5xl">
          خطوتك الجاية <span className="text-primary text-glow">تبدأ من هنا.</span>
        </h2>
        <p className="mx-auto mb-8 max-w-xl text-sm leading-8 text-muted-foreground sm:text-base">
          اختار لعبتك والخدمة اللي تناسبك، وابدأ طلبك من خلال المنصة. ولو محتاج مساعدة، فريق الدعم موجود لمساعدتك.
        </p>
        <div className="flex flex-col justify-center gap-3 sm:flex-row">
          <Button size="lg" className="gradient-gaming glow-red-intense group px-8 font-display text-base" onClick={onScrollToOrder}>
            ابدأ طلبك الآن <ArrowLeft className="mr-2 h-5 w-5 transition-transform group-hover:-translate-x-1" />
          </Button>
          <Button size="lg" variant="outline" className="border-primary/30 px-8 font-display" asChild>
            <a href="https://t.me/XPROBOOSTBOT" target="_blank" rel="noopener noreferrer">
              <MessageCircle className="ml-2 h-4 w-4" /> تواصل عبر Telegram
            </a>
          </Button>
          <Button size="lg" variant="ghost" className="font-display" asChild>
            <Link to="/login?tab=register">إنشاء حساب</Link>
          </Button>
        </div>
      </div>
    </motion.div>
  </section>
);

export default CTASection;
