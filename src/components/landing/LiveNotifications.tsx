import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Bell, CheckCircle, Zap, Gift, ShieldCheck } from "lucide-react";

interface Notification {
  id: string;
  icon: React.ComponentType<any>;
  text: string;
  color: string;
}

const LiveNotifications = () => {
  const [current, setCurrent] = useState(0);

  const notifications: Notification[] = [
    { id: "1", icon: CheckCircle, text: "أحمد أكمل طلب رفع رتبة في Brawl Stars", color: "text-green-500" },
    { id: "2", icon: Zap, text: "طلب جديد: شحن جواهر Clash of Clans", color: "text-primary" },
    { id: "3", icon: Gift, text: "خصم 15% على جميع خدمات Mobile Legends", color: "text-yellow-500" },
    { id: "4", icon: ShieldCheck, text: "معزز جديد انضم للفريق — 5 سنوات خبرة", color: "text-blue-400" },
    { id: "5", icon: CheckCircle, text: "خالد وصل ميثيك في Mobile Legends خلال 48 ساعة", color: "text-green-500" },
    { id: "6", icon: Zap, text: "3 طلبات جديدة في الانتظار — المعززون متاحون الآن", color: "text-primary" },
  ];

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrent(prev => (prev + 1) % notifications.length);
    }, 4000);
    return () => clearInterval(timer);
  }, [notifications.length]);

  const n = notifications[current];

  return (
    <section className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 py-4">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        className="glass-card rounded-full border-glow px-4 py-2.5 flex items-center gap-3 overflow-hidden"
      >
        <div className="flex-shrink-0 relative">
          <Bell className="h-4 w-4 text-primary" />
          <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-primary animate-ping" />
          <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-primary" />
        </div>

        <div className="flex-1 min-w-0 relative h-5">
          <AnimatePresence mode="wait">
            <motion.div
              key={n.id + current}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.3 }}
              className="absolute inset-0 flex items-center"
            >
              <n.icon className={`h-3.5 w-3.5 ${n.color} flex-shrink-0 ml-2`} />
              <span className="text-xs sm:text-sm text-foreground/80 truncate">{n.text}</span>
            </motion.div>
          </AnimatePresence>
        </div>

        <span className="text-[9px] text-muted-foreground whitespace-nowrap flex-shrink-0">مباشر</span>
      </motion.div>
    </section>
  );
};

export default LiveNotifications;
