import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Clock, Gift, Sparkles, Percent, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

interface CouponOffer {
  id: string;
  code: string;
  discount_type: string;
  discount_value: number;
  expires_at: string | null;
  max_discount_amount: number | null;
}

const SpecialOffers = ({ onScrollToOrder }: { onScrollToOrder: () => void }) => {
  // Featured promotional codes shown on the landing page.
  // These are display-only marketing codes; the real validation happens
  // server-side via the validate_coupon RPC when a user applies them.
  const placeholderOffers: CouponOffer[] = [
    { id: "p1", code: "WELCOME15", discount_type: "percentage", discount_value: 15, expires_at: new Date(Date.now() + 86400000 * 3).toISOString(), max_discount_amount: 10 },
    { id: "p2", code: "SUMMER20", discount_type: "percentage", discount_value: 20, expires_at: new Date(Date.now() + 86400000 * 7).toISOString(), max_discount_amount: 15 },
    { id: "p3", code: "VIP10", discount_type: "fixed", discount_value: 10, expires_at: new Date(Date.now() + 86400000 * 5).toISOString(), max_discount_amount: null },
  ];

  const [timeLeft, setTimeLeft] = useState<Record<string, string>>({});

  useEffect(() => {
    const timer = setInterval(() => {
      const newTimes: Record<string, string> = {};
      placeholderOffers.forEach(o => {
        const diff = new Date(o.expires_at!).getTime() - Date.now();
        if (diff <= 0) { newTimes[o.id] = "انتهى"; return; }
        const d = Math.floor(diff / 86400000);
        const h = Math.floor((diff % 86400000) / 3600000);
        const m = Math.floor((diff % 3600000) / 60000);
        const s = Math.floor((diff % 60000) / 1000);
        newTimes[o.id] = d > 0 ? `${d}ي ${h}س ${m}د` : `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
      });
      setTimeLeft(newTimes);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const display = placeholderOffers;



  const gradients = [
    "from-primary/20 to-primary/5",
    "from-yellow-500/20 to-yellow-500/5",
    "from-blue-500/20 to-blue-500/5",
  ];

  return (
    <section className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 py-12">
      <motion.div initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} className="text-center mb-8">
        <h2 className="font-display text-3xl md:text-4xl font-bold mb-2">
          عروض <span className="text-primary text-glow">حصرية</span>
          <Sparkles className="inline h-6 w-6 text-yellow-400 mr-2" />
        </h2>
        <p className="text-muted-foreground text-sm">استغل العروض قبل انتهاء الوقت!</p>
      </motion.div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {display.map((offer, i) => (
          <motion.div
            key={offer.id}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.1 }}
            whileHover={{ y: -4, transition: { duration: 0.2 } }}
            className={`glass-card rounded-2xl border-glow p-5 relative overflow-hidden bg-gradient-to-br ${gradients[i % 3]}`}
          >
            {/* Discount badge */}
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="h-10 w-10 rounded-xl bg-primary/20 flex items-center justify-center">
                  {offer.discount_type === "percentage" ? (
                    <Percent className="h-5 w-5 text-primary" />
                  ) : (
                    <Gift className="h-5 w-5 text-primary" />
                  )}
                </div>
                <div>
                  <div className="font-display font-bold text-2xl text-foreground">
                    {offer.discount_type === "percentage" ? `${offer.discount_value}%` : `$${offer.discount_value}`}
                  </div>
                  <div className="text-[10px] text-muted-foreground">خصم</div>
                </div>
              </div>
            </div>

            {/* Code */}
            <div className="glass-card rounded-lg px-3 py-2 text-center mb-3 border border-dashed border-primary/30">
              <span className="text-xs text-muted-foreground">كود الخصم:</span>
              <div className="font-mono font-bold text-primary text-sm tracking-wider">{offer.code}</div>
            </div>

            {/* Timer */}
            <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground mb-3">
              <Clock className="h-3.5 w-3.5 text-primary" />
              <span>ينتهي خلال:</span>
              <span className="font-mono font-bold text-foreground">{timeLeft[offer.id] || "..."}</span>
            </div>

            {/* CTA */}
            <Button size="sm" className="w-full font-display gap-1" onClick={onScrollToOrder}>
              استخدم العرض
              <ArrowLeft className="h-3.5 w-3.5" />
            </Button>
          </motion.div>
        ))}
      </div>
    </section>
  );
};

export default SpecialOffers;
