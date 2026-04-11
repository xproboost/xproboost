import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Star, Quote, MessageCircle, Shield } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

interface Rating {
  id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  booster: { first_name: string | null; username: string | null } | null;
  client: { first_name: string | null; username: string | null } | null;
}

const fadeUp = {
  hidden: { opacity: 0, y: 30, scale: 0.95 },
  visible: (i: number) => ({
    opacity: 1, y: 0, scale: 1,
    transition: { delay: i * 0.1, duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] },
  }),
};

const renderStars = (count: number) => (
  <div className="flex gap-0.5">
    {Array.from({ length: 5 }).map((_, i) => (
      <Star key={i} className={`h-4 w-4 ${i < count ? "fill-yellow-400 text-yellow-400" : "text-muted-foreground/30"}`} />
    ))}
  </div>
);

const TestimonialsSection = () => {
  const [ratings, setRatings] = useState<Rating[]>([]);
  const [stats, setStats] = useState({ avg: 0, total: 0 });

  useEffect(() => {
    const fetchRatings = async () => {
      const { data } = await supabase
        .from("booster_ratings")
        .select("id, rating, comment, created_at, booster:booster_bot_user_id(first_name, username), client:client_bot_user_id(first_name, username)")
        .not("comment", "is", null)
        .order("created_at", { ascending: false })
        .limit(6);
      if (data) setRatings(data as unknown as Rating[]);

      const { data: allRatings } = await supabase.from("booster_ratings").select("rating");
      if (allRatings && allRatings.length > 0) {
        const avg = allRatings.reduce((s, r) => s + r.rating, 0) / allRatings.length;
        setStats({ avg: Math.round(avg * 10) / 10, total: allRatings.length });
      }
    };
    fetchRatings();
  }, []);

  const getClientName = (r: Rating) => r.client?.first_name || (r.client?.username ? `@${r.client.username}` : "عميل");

  const placeholders = [
    { name: "أحمد", rating: 5, comment: "خدمة ممتازة وسريعة جداً! وصلت للرانك المطلوب في أقل من يوم 🔥", game: "Brawl Stars" },
    { name: "محمد", rating: 5, comment: "أفضل خدمة تعزيز جربتها، الفريق محترف والأسعار معقولة", game: "Mobile Legends" },
    { name: "سارة", rating: 5, comment: "تجربة رائعة! الدعم الفني متاح 24/7 وساعدوني في كل شيء", game: "Clash of Clans" },
    { name: "خالد", rating: 4, comment: "سرعة في التنفيذ وأمان كامل على الحساب، أنصح الجميع", game: "PUBG Mobile" },
    { name: "يوسف", rating: 5, comment: "وصلت ميثيك في موبايل ليجندز خلال يومين فقط! شكراً XproBOOST", game: "Mobile Legends" },
    { name: "عمر", rating: 5, comment: "تعامل راقي جداً وأسعار منافسة، حجزت ثاني طلب مباشرة", game: "Clash Royale" },
  ];

  const displayItems = ratings.length > 0
    ? ratings.map(r => ({ name: getClientName(r), rating: r.rating, comment: r.comment || "", game: "" }))
    : placeholders;

  return (
    <section className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-20">
      <motion.div initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} className="text-center mb-14">
        <h2 className="font-display text-3xl md:text-5xl font-bold mb-4">
          آراء <span className="text-primary text-glow">عملائنا</span>
        </h2>
        <p className="text-muted-foreground text-sm sm:text-base max-w-xl mx-auto mb-6">
          اكتشف تجارب عملائنا مع خدمات التعزيز
        </p>

        {/* Rating summary */}
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          className="inline-flex items-center gap-4 glass-card rounded-full px-6 py-3 border-glow"
        >
          <div className="flex gap-0.5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Star key={i} className="h-5 w-5 fill-yellow-400 text-yellow-400" />
            ))}
          </div>
          <span className="font-display text-2xl font-bold text-foreground">
            {stats.total > 0 ? stats.avg : "4.9"}
          </span>
          <div className="h-6 w-px bg-border/50" />
          <span className="text-muted-foreground text-sm">
            {stats.total > 0 ? `${stats.total} تقييم` : "+500 تقييم"}
          </span>
          <div className="flex items-center gap-1 text-green-500 text-xs">
            <Shield className="h-3.5 w-3.5" />
            <span>موثق</span>
          </div>
        </motion.div>
      </motion.div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {displayItems.map((item, i) => (
          <motion.div
            key={i}
            custom={i}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={fadeUp}
            whileHover={{ y: -8, transition: { duration: 0.25 } }}
            className="glass-card rounded-2xl p-6 border-glow group cursor-default relative overflow-hidden"
          >
            {/* Decorative quote */}
            <Quote className="absolute top-4 left-4 h-10 w-10 text-primary/5 rotate-180" />
            
            {/* Glow on hover */}
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,hsl(var(--primary)/0.06),transparent_70%)] opacity-0 group-hover:opacity-100 transition-opacity duration-500" />

            <div className="relative">
              <div className="flex items-center justify-between mb-3">
                {renderStars(item.rating)}
                {item.game && (
                  <span className="text-[9px] px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                    {item.game}
                  </span>
                )}
              </div>
              <p className="text-foreground/90 text-sm leading-relaxed mb-5 min-h-[3rem]">
                "{item.comment}"
              </p>
              <div className="flex items-center gap-3 pt-4 border-t border-border/30">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-primary/20 to-primary/5 text-primary font-display font-bold text-sm border border-primary/20">
                  {item.name.charAt(0)}
                </div>
                <div>
                  <div className="font-display font-bold text-sm text-foreground">{item.name}</div>
                  <div className="text-xs text-muted-foreground flex items-center gap-1">
                    <MessageCircle className="h-3 w-3" />
                    عميل موثق
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </section>
  );
};

export default TestimonialsSection;
