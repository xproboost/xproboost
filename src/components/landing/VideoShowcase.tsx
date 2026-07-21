import { useState } from "react";
import { motion } from "framer-motion";
import { Play, X, Video } from "lucide-react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { getGameBanner } from "@/lib/gameImages";

interface Trailer {
  game: string;
  title: string;
  youtubeId: string;
  duration: string;
}

// Official / popular gameplay & trailer videos
const TRAILERS: Trailer[] = [
  { game: "PUBG Mobile", title: "PUBG Mobile — أفضل لحظات الفوز", youtubeId: "eNS4-1L18BU", duration: "2:45" },
  { game: "Mobile Legends: Bang Bang", title: "Mobile Legends — احترافي على أعلى مستوى", youtubeId: "T-fnl3aC2c8", duration: "3:12" },
  { game: "Clash of Clans", title: "Clash of Clans — رفع القرية للمستوى الأعلى", youtubeId: "-fdW5jvVUEc", duration: "2:30" },
  { game: "Brawl Stars", title: "Brawl Stars — Championship Highlights", youtubeId: "d8UbwZaCzGA", duration: "2:58" },
  { game: "Free Fire", title: "Free Fire — رفع الرانك السريع", youtubeId: "eNa0iaAYP7Q", duration: "3:24" },
  { game: "Call of Duty: Mobile", title: "COD Mobile — تكتيكات القمة", youtubeId: "9lyaQOxRPCQ", duration: "2:47" },
];

const VideoShowcase = () => {
  const [active, setActive] = useState<Trailer | null>(null);

  return (
    <section className="relative z-10 py-14 sm:py-20 px-4 sm:px-6">
      <div className="max-w-7xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-10 sm:mb-14"
        >
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-primary/30 bg-primary/5 mb-4">
            <Video className="h-3.5 w-3.5 text-primary" />
            <span className="text-xs font-bold text-primary uppercase tracking-wider">فيديوهات وشروحات</span>
          </div>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-display font-black text-foreground mb-3">
            شاهد <span className="text-primary text-glow">اللعب الاحترافي</span>
          </h2>
          <p className="text-muted-foreground text-sm sm:text-base max-w-2xl mx-auto">
            مقاطع مختارة تعرض مستوى الأداء الذي نقدّمه لكل عميل — من رفع الرانك إلى أفضل الاستراتيجيات
          </p>
        </motion.div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {TRAILERS.map((t, i) => {
            const thumb = `https://i.ytimg.com/vi/${t.youtubeId}/hqdefault.jpg`;
            const fallback = getGameBanner(t.game);
            return (
              <motion.button
                key={t.youtubeId}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.06 }}
                onClick={() => setActive(t)}
                className="group relative aspect-video overflow-hidden rounded-2xl border border-border/40 bg-card hover:border-primary/50 transition-all hover-scale text-right"
                aria-label={`تشغيل: ${t.title}`}
              >
                <img
                  src={thumb}
                  alt={t.title}
                  loading="lazy"
                  onError={(e) => { if (fallback) (e.target as HTMLImageElement).src = fallback; }}
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-background/95 via-background/40 to-transparent" />

                {/* Play button */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="h-16 w-16 sm:h-20 sm:w-20 rounded-full bg-primary/90 backdrop-blur flex items-center justify-center glow-red-intense group-hover:scale-110 transition-transform">
                    <Play className="h-7 w-7 sm:h-9 sm:w-9 text-white fill-white mr-1" />
                  </div>
                </div>

                {/* Duration */}
                <div className="absolute top-3 left-3 px-2 py-1 rounded-md bg-black/70 backdrop-blur text-white text-[11px] font-mono">
                  {t.duration}
                </div>

                {/* Info */}
                <div className="absolute bottom-0 right-0 left-0 p-4">
                  <div className="text-[10px] font-bold text-primary uppercase tracking-wider mb-1">{t.game}</div>
                  <div className="text-sm sm:text-base font-display font-bold text-foreground line-clamp-1">{t.title}</div>
                </div>
              </motion.button>
            );
          })}
        </div>
      </div>

      <Dialog open={!!active} onOpenChange={(o) => !o && setActive(null)}>
        <DialogContent className="max-w-4xl p-0 border-primary/30 overflow-hidden bg-black">
          <button
            onClick={() => setActive(null)}
            className="absolute top-3 left-3 z-10 h-9 w-9 rounded-full bg-black/60 backdrop-blur flex items-center justify-center text-white hover:bg-primary transition-colors"
            aria-label="إغلاق الفيديو"
          >
            <X className="h-4 w-4" />
          </button>
          {active && (
            <div className="aspect-video w-full">
              <iframe
                src={`https://www.youtube.com/embed/${active.youtubeId}?autoplay=1&rel=0`}
                title={active.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="w-full h-full"
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
};

export default VideoShowcase;
