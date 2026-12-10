import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ShoppingCart, MessageCircle, X, ArrowUp } from "lucide-react";
import { Button } from "@/components/ui/button";

const FloatingCTA = () => {
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const onScroll = () => setShowScrollTop(window.scrollY > 600);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const scrollToOrder = () => {
    document.getElementById("order")?.scrollIntoView({ behavior: "smooth" });
    setExpanded(false);
  };

  return (
    <>
      {/* Floating action buttons */}
      <div className="fixed bottom-6 left-6 z-40 flex flex-col gap-3 items-center">
        <AnimatePresence>
          {expanded && (
            <>
              <motion.div
                initial={{ opacity: 0, scale: 0.5, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.5, y: 20 }}
                transition={{ delay: 0.1 }}
              >
                <Button
                  size="icon"
                  className="h-12 w-12 rounded-full bg-card border border-border/50 shadow-lg hover:bg-card/80"
                  onClick={scrollToOrder}
                  title="اطلب الآن"
                  aria-label="بدء طلب جديد"
                >
                  <ShoppingCart className="h-5 w-5 text-primary" />
                </Button>
              </motion.div>
              <motion.div
                initial={{ opacity: 0, scale: 0.5, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.5, y: 20 }}
              >
                <Button
                  size="icon"
                  className="h-12 w-12 rounded-full bg-card border border-border/50 shadow-lg hover:bg-card/80"
                  asChild
                  title="تلجرام"
                >
                  <a href="https://t.me/XPROBOOSTBOT" target="_blank" rel="noopener" aria-label="فتح محادثة Xpro BOOST على Telegram">
                    <MessageCircle className="h-5 w-5 text-primary" />
                  </a>
                </Button>
              </motion.div>
            </>
          )}
        </AnimatePresence>

        <motion.div whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.95 }}>
          <Button
            size="icon"
            className="h-14 w-14 rounded-full glow-red-intense gradient-gaming shadow-xl"
            onClick={() => setExpanded(!expanded)}
            aria-label={expanded ? "إغلاق الإجراءات السريعة" : "فتح الإجراءات السريعة"}
            aria-expanded={expanded}
          >
            {expanded ? (
              <X className="h-6 w-6 text-primary-foreground" />
            ) : (
              <ShoppingCart className="h-6 w-6 text-primary-foreground" />
            )}
          </Button>
        </motion.div>
      </div>

      {/* Scroll to top */}
      <AnimatePresence>
        {showScrollTop && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="fixed bottom-6 right-6 z-40"
          >
            <Button
              size="icon"
              variant="outline"
              className="h-10 w-10 rounded-full border-border/50 bg-card/80 backdrop-blur-sm"
              onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
              aria-label="العودة إلى أعلى الصفحة"
            >
              <ArrowUp className="h-4 w-4" />
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default FloatingCTA;
