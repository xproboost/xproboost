import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, X, Zap, Gift, Percent } from "lucide-react";

const announcements = [
  { icon: Percent, text: "خصم 15% لأول طلب — استخدم كود WELCOME15", cta: "اطلب الآن", href: "#order" },
  { icon: Gift, text: "اكسب كاش باك 5% مع كل طلب في محفظتك", cta: "اعرف أكثر", href: "#services" },
  { icon: Zap, text: "دعم فوري 24/7 عبر تلجرام — رد خلال دقائق", cta: "افتح الشات", href: "https://t.me/XPROBOOSTBOT" },
];

const AnnouncementBar = () => {
  const [i, setI] = useState(0);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setI(x => (x + 1) % announcements.length), 5000);
    return () => clearInterval(t);
  }, []);

  if (hidden) return null;
  const A = announcements[i];

  return (
    <div className="relative z-30 bg-gradient-to-l from-primary/20 via-primary/10 to-primary/20 border-b border-primary/20 backdrop-blur-md overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,hsl(var(--primary)/0.15),transparent_70%)] pointer-events-none animate-pulse" />
      <div className="relative max-w-7xl mx-auto flex items-center justify-between gap-3 px-4 py-2 text-xs sm:text-sm">
        <AnimatePresence mode="wait">
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.3 }}
            className="flex items-center gap-2 flex-1 min-w-0"
          >
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-[0_0_12px_hsl(var(--primary))]">
              <A.icon className="h-3.5 w-3.5" />
            </span>
            <span className="font-display font-bold truncate text-foreground">{A.text}</span>
            <a
              href={A.href}
              target={A.href.startsWith("http") ? "_blank" : undefined}
              rel="noopener"
              className="hidden sm:inline-flex items-center gap-1 text-primary hover:text-primary/80 font-bold text-xs whitespace-nowrap"
            >
              {A.cta}
              <Sparkles className="h-3 w-3" />
            </a>
          </motion.div>
        </AnimatePresence>
        <button
          onClick={() => setHidden(true)}
          aria-label="إغلاق الإعلان"
          className="shrink-0 opacity-60 hover:opacity-100 transition-opacity"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

export default AnnouncementBar;
