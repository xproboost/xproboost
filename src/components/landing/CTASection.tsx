import { motion } from "framer-motion";
import { ArrowLeft, Sparkles, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import ctaHero from "@/assets/sections/cta-hero.jpg";

interface CTASectionProps {
  onScrollToOrder: () => void;
}

const CTASection = ({ onScrollToOrder }: CTASectionProps) => (
  <section className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 py-16 text-center">
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      whileInView={{ opacity: 1, scale: 1 }}
      viewport={{ once: true }}
      className="relative rounded-2xl sm:rounded-3xl p-6 sm:p-8 md:p-14 border border-primary/30 overflow-hidden shadow-[0_30px_100px_-30px_hsl(var(--primary)/0.5)]"
    >
      {/* Cinematic background image */}
      <img
        src={ctaHero}
        alt=""
        aria-hidden
        loading="lazy"
        decoding="async"
        width={1920}
        height={1080}
        className="absolute inset-0 w-full h-full object-cover opacity-40"
      />
      {/* Layered overlays */}
      <div className="absolute inset-0 bg-gradient-to-br from-background/95 via-background/80 to-background/95 pointer-events-none" />
      <div className="absolute top-0 right-0 w-40 h-40 bg-primary/20 rounded-full blur-[80px] pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-32 h-32 bg-accent/15 rounded-full blur-[60px] pointer-events-none" />

      <div className="relative">
        <motion.div
          initial={{ scale: 0 }}
          whileInView={{ scale: 1 }}
          viewport={{ once: true }}
          className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 border border-primary/20"
        >
          <Sparkles className="h-7 w-7 text-primary" />
        </motion.div>

        <h2 className="font-display text-2xl sm:text-3xl md:text-4xl font-bold mb-3">
          جاهز تبدأ <span className="text-primary text-glow">رحلتك</span>؟
        </h2>
        <p className="text-muted-foreground mb-6 max-w-lg mx-auto text-xs sm:text-sm md:text-base leading-relaxed">
          انضم لآلاف اللاعبين اللي وثقوا فينا. اطلب الآن مباشرة أو سجّل حساب لتتابع طلباتك وتكسب مكافآت حصرية.
        </p>

        <div className="flex flex-col sm:flex-row gap-3 justify-center mb-6">
          <Button
            size="lg"
            className="glow-red-intense font-display text-base sm:text-lg px-8 py-6 sm:px-10 gradient-gaming group"
            onClick={onScrollToOrder}
          >
            اطلب الآن
            <ArrowLeft className="h-5 w-5 mr-2 group-hover:-translate-x-1 transition-transform" />
          </Button>
          <Button
            size="lg"
            variant="outline"
            className="border-primary/30 hover:bg-primary/10 font-display text-base sm:text-lg px-8 py-6 sm:px-10"
            asChild
          >
            <Link to="/login?tab=register">سجّل حساب مجاناً</Link>
          </Button>
        </div>

        <div className="flex items-center justify-center gap-2 text-muted-foreground text-xs">
          <Users className="h-4 w-4" />
          <span>أكثر من <span className="text-primary font-bold">12,000+</span> لاعب يثقون بنا</span>
        </div>
      </div>
    </motion.div>
  </section>
);

export default CTASection;
