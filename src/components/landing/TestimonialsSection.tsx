import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Star, Quote, MessageCircle } from "lucide-react";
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
  hidden: { opacity: 0, y: 30 },
  visible: (i: number) => ({
    opacity: 1, y: 0,
    transition: { delay: i * 0.12, duration: 0.5, ease: "easeOut" as const },
  }),
};

const renderStars = (count: number) => (
  <div className="flex gap-0.5">
    {Array.from({ length: 5 }).map((_, i) => (
      <Star
        key={i}
        className={`h-4 w-4 ${i < count ? "fill-yellow-400 text-yellow-400" : "text-muted-foreground/30"}`}
      />
    ))}
  </div>
);

const TestimonialsSection = () => {
  const [ratings, setRatings] = useState<Rating[]>([]);
  const [stats, setStats] = useState({ avg: 0, total: 0 });

  useEffect(() => {
    const fetchRatings = async () => {
      const { data, error } = await supabase
        .from("booster_ratings")
        .select("id, rating, comment, created_at, booster:booster_bot_user_id(first_name, username), client:client_bot_user_id(first_name, username)")
        .not("comment", "is", null)
        .order("created_at", { ascending: false })
        .limit(6);

      if (!error && data) {
        setRatings(data as unknown as Rating[]);
      }

      // Get stats
      const { data: allRatings } = await supabase
        .from("booster_ratings")
        .select("rating");

      if (allRatings && allRatings.length > 0) {
        const avg = allRatings.reduce((s, r) => s + r.rating, 0) / allRatings.length;
        setStats({ avg: Math.round(avg * 10) / 10, total: allRatings.length });
      }
    };

    fetchRatings();
  }, []);

  const getClientName = (r: Rating) => {
    if (r.client?.first_name) return r.client.first_name;
    if (r.client?.username) return `@${r.client.username}`;
    return "عميل";
  };

  // If no ratings with comments, show placeholder testimonials
  const placeholders = [
    { name: "أحمد", rating: 5, comment: "خدمة ممتازة وسريعة جداً! وصلت للرانك المطلوب في أقل من يوم 🔥" },
    { name: "محمد", rating: 5, comment: "أفضل خدمة تعزيز جربتها، الفريق محترف والأسعار معقولة" },
    { name: "سارة", rating: 5, comment: "تجربة رائعة! الدعم الفني متاح 24/7 وساعدوني في كل شيء" },
    { name: "خالد", rating: 4, comment: "سرعة في التنفيذ وأمان كامل على الحساب، أنصح الجميع" },
    { name: "يوسف", rating: 5, comment: "وصلت ميثيك في موبايل ليجندز خلال يومين فقط! شكراً XproBOOST" },
    { name: "عمر", rating: 5, comment: "تعامل راقي جداً وأسعار منافسة، حجزت ثاني طلب مباشرة" },
  ];

  const displayRatings = ratings.length > 0 ? ratings : null;
  const displayItems = displayRatings
    ? displayRatings.map((r) => ({ name: getClientName(r), rating: r.rating, comment: r.comment || "" }))
    : placeholders;

  return (
    <section className="relative z-10 max-w-7xl mx-auto px-6 py-20">
      <motion.div
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true }}
        className="text-center mb-14"
      >
        <h2 className="font-display text-4xl md:text-5xl font-bold mb-4">
          آراء <span className="text-primary text-glow">عملائنا</span>
        </h2>
        <p className="text-muted-foreground text-lg max-w-xl mx-auto mb-6">
          اكتشف تجارب عملائنا مع خدمات التعزيز
        </p>

        {/* Stats summary */}
        {(stats.total > 0 || !displayRatings) && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            className="inline-flex items-center gap-3 glass-card rounded-full px-6 py-3 border-glow"
          >
            <div className="flex gap-0.5">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star key={i} className="h-5 w-5 fill-yellow-400 text-yellow-400" />
              ))}
            </div>
            <span className="font-display text-xl font-bold text-foreground">
              {stats.total > 0 ? stats.avg : "4.9"}
            </span>
            <span className="text-muted-foreground text-sm">
              ({stats.total > 0 ? `${stats.total} تقييم` : "+500 تقييم"})
            </span>
          </motion.div>
        )}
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
            whileHover={{ y: -6, transition: { duration: 0.2 } }}
            className="glass-card rounded-xl p-6 border-glow group cursor-default relative overflow-hidden"
          >
            {/* Quote icon */}
            <Quote className="absolute top-4 left-4 h-8 w-8 text-primary/10 rotate-180" />

            {/* Stars */}
            <div className="mb-3">{renderStars(item.rating)}</div>

            {/* Comment */}
            <p className="text-foreground/90 text-sm leading-relaxed mb-4 min-h-[3rem]">
              "{item.comment}"
            </p>

            {/* Client info */}
            <div className="flex items-center gap-3 pt-3 border-t border-border/30">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-primary font-display font-bold text-sm">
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
          </motion.div>
        ))}
      </div>
    </section>
  );
};

export default TestimonialsSection;
