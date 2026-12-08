import { useState } from "react";
import { motion } from "framer-motion";
import { Sparkles, X, ArrowLeft } from "lucide-react";

const AnnouncementBar = () => {
  const [hidden, setHidden] = useState(false);
  if (hidden) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      className="relative z-30 overflow-hidden border-b border-primary/20 bg-gradient-to-l from-primary/15 via-primary/5 to-primary/15 backdrop-blur-md"
    >
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,hsl(var(--primary)/0.12),transparent_70%)] pointer-events-none" />
      <div className="relative max-w-7xl mx-auto flex items-center justify-between gap-3 px-4 py-2 text-xs sm:text-sm">
        <div className="flex items-center gap-2 min-w-0">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <Sparkles className="h-3.5 w-3.5" />
          </span>
          <span className="font-display font-bold truncate text-foreground">
            الألعاب والخدمات المعروضة تتغير حسب التوفر — راجع التفاصيل والسعر قبل تأكيد طلبك.
          </span>
          <a href="#services" className="hidden sm:inline-flex items-center gap-1 text-primary hover:text-primary/80 font-bold text-xs whitespace-nowrap">
            تصفّح الخدمات
            <ArrowLeft className="h-3 w-3" />
          </a>
        </div>
        <button
          onClick={() => setHidden(true)}
          aria-label="إغلاق التنبيه"
          className="shrink-0 opacity-60 hover:opacity-100 transition-opacity"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </motion.div>
  );
};

export default AnnouncementBar;
