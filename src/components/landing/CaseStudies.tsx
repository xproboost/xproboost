import { motion } from "framer-motion";
import { TrendingUp, Trophy, Clock, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import cs1 from "@/assets/sections/case-study-1.jpg";
import cs2 from "@/assets/sections/case-study-2.jpg";
import cs3 from "@/assets/sections/case-study-3.jpg";

interface Props {
  onScrollToOrder: () => void;
}

const studies = [
  {
    img: cs1,
    game: "Mobile Legends",
    title: "من Warrior إلى Mythic في 5 أيام",
    metric: "+1,240 نقطة",
    time: "5 أيام",
    boost: "+68% winrate",
    color: "from-red-500/20 to-transparent",
  },
  {
    img: cs2,
    game: "PUBG Mobile",
    title: "الفريق وصل Conqueror لأول مرة",
    metric: "Top 500",
    time: "10 أيام",
    boost: "+42% K/D",
    color: "from-orange-500/20 to-transparent",
  },
  {
    img: cs3,
    game: "Free Fire",
    title: "شحن جواهر بأفضل سعر بالمنطقة",
    metric: "24,000💎",
    time: "3 دقائق",
    boost: "أرخص 22%",
    color: "from-yellow-500/20 to-transparent",
  },
];

const CaseStudies = ({ onScrollToOrder }: Props) => (
  <section className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-20">
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      className="text-center mb-12"
    >
      <span className="inline-block bg-primary/10 border border-primary/20 text-primary text-[11px] font-display font-bold tracking-widest px-3 py-1 rounded-full mb-4">
        قصص نجاح حقيقية
      </span>
      <h2 className="font-display text-3xl md:text-5xl font-bold mb-3">
        نتائج <span className="text-primary text-glow">موثقة</span> لعملائنا
      </h2>
      <p className="text-muted-foreground max-w-xl mx-auto text-sm sm:text-base">
        لاعبون حقيقيون، أرقام حقيقية — شوف كيف غيّرنا رحلتهم.
      </p>
    </motion.div>

    <div className="grid md:grid-cols-3 gap-5">
      {studies.map((s, i) => (
        <motion.article
          key={i}
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: i * 0.1 }}
          whileHover={{ y: -8 }}
          className="group relative overflow-hidden rounded-2xl border border-primary/20 bg-card shadow-[0_20px_60px_-25px_hsl(var(--primary)/0.4)]"
        >
          <div className="relative h-56 overflow-hidden">
            <img
              src={s.img}
              alt={s.title}
              loading="lazy"
              width={1024}
              height={1024}
              className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
            />
            <div className={`absolute inset-0 bg-gradient-to-t ${s.color} to-black/70`} />
            <span className="absolute top-3 right-3 bg-black/70 backdrop-blur-md text-white text-[10px] font-display font-bold px-2 py-1 rounded-md border border-white/10">
              {s.game}
            </span>
            <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between">
              <div className="flex items-center gap-1 text-primary bg-black/60 backdrop-blur-md px-2 py-1 rounded-md border border-primary/30">
                <TrendingUp className="h-3 w-3" />
                <span className="text-[11px] font-display font-bold">{s.metric}</span>
              </div>
            </div>
          </div>

          <div className="p-5">
            <h3 className="font-display font-bold text-base sm:text-lg mb-3 leading-tight group-hover:text-primary transition-colors">
              {s.title}
            </h3>
            <div className="flex items-center justify-between text-xs text-muted-foreground border-t border-border/50 pt-3">
              <span className="flex items-center gap-1"><Clock className="h-3 w-3 text-primary" />{s.time}</span>
              <span className="flex items-center gap-1"><Trophy className="h-3 w-3 text-primary" />{s.boost}</span>
            </div>
          </div>
        </motion.article>
      ))}
    </div>

    <div className="text-center mt-10">
      <Button size="lg" onClick={onScrollToOrder} className="glow-primary font-display gradient-gaming group">
        ابدأ قصتك الآن
        <ArrowLeft className="h-4 w-4 mr-2 group-hover:-translate-x-1 transition-transform" />
      </Button>
    </div>
  </section>
);

export default CaseStudies;
