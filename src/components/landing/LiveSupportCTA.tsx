import { motion } from "framer-motion";
import { MessageCircle, Send, Clock, HeadphonesIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

const LiveSupportCTA = () => (
  <section className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 py-12">
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      className="relative overflow-hidden rounded-2xl border border-primary/30 p-6 sm:p-8 bg-gradient-to-br from-primary/5 via-card to-card"
    >
      <div className="absolute -top-16 -right-16 w-40 h-40 bg-primary/20 rounded-full blur-3xl" />
      <div className="absolute -bottom-16 -left-16 w-40 h-40 bg-primary/10 rounded-full blur-3xl" />

      <div className="relative flex flex-col sm:flex-row items-center gap-6">
        <div className="relative">
          <div className="h-16 w-16 rounded-2xl bg-primary/15 border border-primary/30 flex items-center justify-center">
            <HeadphonesIcon className="h-8 w-8 text-primary" />
          </div>
          <span className="absolute -top-1 -right-1 flex h-4 w-4">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-500 opacity-75" />
            <span className="relative inline-flex rounded-full h-4 w-4 bg-green-500 border-2 border-card" />
          </span>
        </div>

        <div className="flex-1 text-center sm:text-right">
          <h3 className="font-display text-xl sm:text-2xl font-bold mb-1">
            محتاج <span className="text-primary">مساعدة فورية</span>؟
          </h3>
          <p className="text-muted-foreground text-sm flex items-center justify-center sm:justify-start gap-2 flex-wrap">
            <Clock className="h-3.5 w-3.5 text-green-500" />
            متاحين 24/7 — متوسط الرد: أقل من دقيقة
          </p>
        </div>

        <div className="flex gap-2 flex-col sm:flex-row w-full sm:w-auto">
          <Button asChild className="font-display gap-2 glow-primary">
            <a href="https://t.me/XPROBOOSTBOT" target="_blank" rel="noopener">
              <Send className="h-4 w-4" /> تلجرام
            </a>
          </Button>
          <Button asChild variant="outline" className="font-display gap-2 border-primary/30">
            <a href="https://wa.me/201000000000" target="_blank" rel="noopener">
              <MessageCircle className="h-4 w-4" /> واتساب
            </a>
          </Button>
        </div>
      </div>
    </motion.div>
  </section>
);

export default LiveSupportCTA;
