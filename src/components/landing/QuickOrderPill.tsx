import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Zap, X } from "lucide-react";

interface Props {
  onScrollToOrder: () => void;
}

const QuickOrderPill = ({ onScrollToOrder }: Props) => {
  const [show, setShow] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setShow(true), 3500);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    const onScroll = () => {
      // hide when near order section
      const el = document.getElementById("order");
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight && rect.bottom > 0) setShow(false);
      else if (!dismissed) setShow(true);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [dismissed]);

  if (dismissed) return null;

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0, y: 40, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 40, scale: 0.9 }}
          transition={{ type: "spring", damping: 20 }}
          className="fixed z-40 left-1/2 -translate-x-1/2 bottom-24 md:bottom-8 flex items-center gap-2 pl-2 pr-1 py-1 rounded-full bg-background/80 backdrop-blur-xl border border-primary/40 shadow-[0_10px_40px_-5px_hsl(var(--primary)/0.6)]"
        >
          <span className="relative flex h-2 w-2 mr-1">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-primary" />
          </span>
          <span className="text-xs sm:text-sm font-display font-bold text-foreground whitespace-nowrap">
            جاهز تطلب؟ اطلب الآن بدون تسجيل
          </span>
          <button
            onClick={onScrollToOrder}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-primary text-primary-foreground text-xs sm:text-sm font-display font-bold hover:bg-primary/90 transition-colors active:scale-95"
          >
            <Zap className="h-3.5 w-3.5" />
            اطلب
          </button>
          <button
            onClick={() => setDismissed(true)}
            aria-label="إخفاء"
            className="p-1.5 rounded-full text-muted-foreground hover:text-foreground transition-colors"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default QuickOrderPill;
