import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle, Clock, Zap, Trophy, ChevronLeft } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { getGameImage } from "@/lib/gameImages";
import { useCurrency } from "@/hooks/useCurrency";

interface RecentOrder {
  id: string;
  status: string;
  final_price: number;
  created_at: string;
  gameName: string;
  packageName: string;
  serviceType: string;
}

const serviceTypeLabels: Record<string, string> = {
  rank_boost: "رفع رتبة",
  trophy_push: "دفع كؤوس",
  farming: "فارمنج",
  coaching: "تدريب",
  top_up: "شحن",
  level_boost: "رفع مستوى",
  win_boost: "فوز",
  prestige: "برستيج",
  challenge: "تحديات",
};

const RecentOrders = () => {
  const { format } = useCurrency();
  const [orders, setOrders] = useState<RecentOrder[]>([]);
  const [visibleIndex, setVisibleIndex] = useState(0);

  useEffect(() => {
    const fetchOrders = async () => {
      const { data, error } = await supabase.rpc("get_recent_completed_orders", { _limit: 10 });
      if (error || !data) return;
      const mapped: RecentOrder[] = (data as any[]).map((o) => ({
        id: o.id,
        status: "completed",
        final_price: Number(o.final_price ?? 0),
        created_at: o.completed_at,
        gameName: o.game_name || "لعبة",
        packageName: o.package_name || "باقة",
        serviceType: o.service_type || "",
      }));
      setOrders(mapped);
    };
    fetchOrders();
  }, []);


  // Auto-rotate
  useEffect(() => {
    if (orders.length <= 1) return;
    const timer = setInterval(() => {
      setVisibleIndex(prev => (prev + 1) % orders.length);
    }, 3000);
    return () => clearInterval(timer);
  }, [orders.length]);

  // Placeholders if no real orders
  const placeholders: RecentOrder[] = [
    { id: "1", status: "completed", final_price: 25, created_at: new Date().toISOString(), gameName: "Brawl Stars", packageName: "رفع كؤوس 500", serviceType: "trophy_push" },
    { id: "2", status: "completed", final_price: 40, created_at: new Date().toISOString(), gameName: "Mobile Legends: Bang Bang", packageName: "رفع رتبة ميثيك", serviceType: "rank_boost" },
    { id: "3", status: "completed", final_price: 15, created_at: new Date().toISOString(), gameName: "Clash of Clans", packageName: "شحن جواهر", serviceType: "top_up" },
    { id: "4", status: "completed", final_price: 35, created_at: new Date().toISOString(), gameName: "PUBG Mobile", packageName: "رفع مستوى", serviceType: "level_boost" },
    { id: "5", status: "completed", final_price: 20, created_at: new Date().toISOString(), gameName: "Clash Royale", packageName: "دفع كؤوس", serviceType: "trophy_push" },
  ];

  const displayOrders = orders.length > 0 ? orders : placeholders;
  const current = displayOrders[visibleIndex % displayOrders.length];

  const timeAgo = (dateStr: string) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return `منذ ${mins || 1} دقيقة`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `منذ ${hrs} ساعة`;
    return `منذ ${Math.floor(hrs / 24)} يوم`;
  };

  return (
    <section className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 py-12">
      <motion.div
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true }}
        className="text-center mb-8"
      >
        <h2 className="font-display text-3xl md:text-4xl font-bold mb-2">
          طلبات <span className="text-primary text-glow">اكتملت للتو</span>
        </h2>
        <p className="text-muted-foreground text-sm">
          آخر الطلبات المنفذة بنجاح — دليل حي على جودة خدماتنا
        </p>
      </motion.div>

      {/* Live ticker */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        className="glass-card rounded-2xl border-glow p-5 overflow-hidden"
      >
        <div className="flex items-center gap-2 mb-4">
          <span className="relative flex h-3 w-3">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-3 w-3 bg-green-500" />
          </span>
          <span className="text-xs font-medium text-green-500">مباشر</span>
        </div>

        <div className="relative min-h-[80px]">
          <AnimatePresence mode="wait">
            <motion.div
              key={current.id + visibleIndex}
              initial={{ opacity: 0, x: -30 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 30 }}
              transition={{ duration: 0.4 }}
              className="flex items-center gap-4"
            >
              {/* Game icon */}
              <div className="flex-shrink-0 h-14 w-14 rounded-xl bg-primary/10 flex items-center justify-center overflow-hidden">
                {getGameImage(current.gameName) ? (
                  <img src={getGameImage(current.gameName)!} alt={current.gameName} className="h-10 w-10 object-contain" />
                ) : (
                  <Trophy className="h-6 w-6 text-primary" />
                )}
              </div>

              {/* Details */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-display font-bold text-foreground text-sm truncate">
                    {current.packageName}
                  </span>
                  {current.serviceType && (
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 whitespace-nowrap">
                      {serviceTypeLabels[current.serviceType] || current.serviceType}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <Zap className="h-3 w-3 text-primary" />
                    {current.gameName}
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {timeAgo(current.created_at)}
                  </span>
                </div>
              </div>

              {/* Price + status */}
              <div className="flex-shrink-0 text-left">
                <div className="font-display font-bold text-primary text-lg">
                  {format(current.final_price)}
                </div>
                <div className="flex items-center gap-1 text-green-500 text-[10px]">
                  <CheckCircle className="h-3 w-3" />
                  مكتمل
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Progress dots */}
        <div className="flex items-center justify-center gap-1.5 mt-4">
          {displayOrders.slice(0, 5).map((_, i) => {
            const isCurrent = i === visibleIndex % displayOrders.length;
            return (
              <button
                key={i}
                onClick={() => setVisibleIndex(i)}
                aria-label={`عرض الطلب رقم ${i + 1} من ${Math.min(5, displayOrders.length)}`}
                aria-current={isCurrent ? "true" : undefined}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  isCurrent ? "w-6 bg-primary" : "w-1.5 bg-muted-foreground/30"
                }`}
              />
            );
          })}
        </div>
      </motion.div>
    </section>
  );
};

export default RecentOrders;
