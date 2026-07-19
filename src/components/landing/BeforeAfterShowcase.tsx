import { useRef, useState } from "react";
import { motion, useInView } from "framer-motion";
import { ArrowLeftRight, Trophy, TrendingUp } from "lucide-react";
import beforeAfter from "@/assets/sections/before-after.jpg";

interface Props {
  onScrollToOrder: () => void;
}

const BeforeAfterShowcase = ({ onScrollToOrder }: Props) => {
  const [pos, setPos] = useState(50);
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-100px" });

  return (
    <section className="relative py-16 sm:py-24 px-4 sm:px-6 overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-primary/[0.03] to-transparent pointer-events-none" />
      <div className="max-w-6xl mx-auto relative">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.5 }}
          className="text-center mb-10"
        >
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 border border-primary/25 text-primary text-xs font-display font-bold mb-4">
            <TrendingUp className="h-3.5 w-3.5" /> نتائج حقيقية
          </div>
          <h2 className="font-display text-3xl sm:text-5xl font-bold leading-tight">
            من <span className="text-muted-foreground">مبتدئ</span> إلى{" "}
            <span className="text-primary drop-shadow-[0_0_20px_hsl(var(--primary)/0.5)]">أسطورة</span>
          </h2>
          <p className="text-muted-foreground mt-3 max-w-xl mx-auto text-sm sm:text-base">
            اسحب الشريط لترى الفرق قبل وبعد رفع الحساب مع فريقنا
          </p>
        </motion.div>

        <div ref={ref}>
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={inView ? { opacity: 1, scale: 1 } : {}}
            transition={{ duration: 0.6 }}
            className="relative rounded-2xl overflow-hidden border border-white/10 shadow-[0_30px_80px_-20px_hsl(var(--primary)/0.35)] select-none"
            style={{ aspectRatio: "16/9" }}
          >
            <img src={beforeAfter} alt="مقارنة قبل وبعد" className="absolute inset-0 w-full h-full object-cover" loading="lazy" width={1920} height={1080} />
            <div
              className="absolute inset-0 bg-gradient-to-r from-background/85 via-background/40 to-transparent"
              style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}
            />

            {/* Labels */}
            <div className="absolute top-4 right-4 sm:top-6 sm:right-6 px-3 py-1.5 rounded-full bg-black/60 backdrop-blur-md border border-white/10 text-xs sm:text-sm font-display font-bold text-muted-foreground">
              قبل • Bronze
            </div>
            <div className="absolute bottom-4 left-4 sm:bottom-6 sm:left-6 px-3 py-1.5 rounded-full bg-primary/90 backdrop-blur-md border border-primary text-xs sm:text-sm font-display font-bold text-primary-foreground shadow-[0_0_20px_hsl(var(--primary)/0.7)]">
              <Trophy className="inline h-3.5 w-3.5 ml-1" /> بعد • Legendary
            </div>

            {/* Divider handle */}
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-primary shadow-[0_0_20px_hsl(var(--primary))] pointer-events-none"
              style={{ left: `${pos}%` }}
            >
              <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-12 w-12 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-[0_0_30px_hsl(var(--primary))] pointer-events-none">
                <ArrowLeftRight className="h-5 w-5" />
              </div>
            </div>

            <input
              type="range"
              min={0}
              max={100}
              value={pos}
              onChange={(e) => setPos(Number(e.target.value))}
              aria-label="اسحب لعرض المقارنة"
              className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize"
            />
          </motion.div>

          <div className="grid grid-cols-3 gap-3 sm:gap-4 mt-6">
            {[
              { v: "3-7", l: "أيام لإكمال الرفع" },
              { v: "+250%", l: "زيادة في نسبة الفوز" },
              { v: "100%", l: "ضمان الوصول للرتبة" },
            ].map((s, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 20 }}
                animate={inView ? { opacity: 1, y: 0 } : {}}
                transition={{ delay: 0.2 + i * 0.1 }}
                className="text-center p-4 rounded-xl bg-card/50 border border-white/5 backdrop-blur-sm"
              >
                <div className="font-display text-xl sm:text-3xl font-bold text-primary">{s.v}</div>
                <div className="text-[11px] sm:text-xs text-muted-foreground mt-1">{s.l}</div>
              </motion.div>
            ))}
          </div>

          <div className="text-center mt-8">
            <button
              onClick={onScrollToOrder}
              className="inline-flex items-center gap-2 px-8 py-4 rounded-xl bg-primary text-primary-foreground font-display font-bold hover:bg-primary/90 shadow-[0_15px_40px_-10px_hsl(var(--primary)/0.55)] transition-all active:scale-95"
            >
              ابدأ رحلتك الآن
              <TrendingUp className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};

export default BeforeAfterShowcase;
