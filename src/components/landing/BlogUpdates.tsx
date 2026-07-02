import { motion } from "framer-motion";
import { Calendar, ArrowLeft } from "lucide-react";
import blog1 from "@/assets/sections/blog-1.jpg";
import blog2 from "@/assets/sections/blog-2.jpg";
import blog3 from "@/assets/sections/blog-3.jpg";

const posts = [
  { img: blog1, tag: "تحديث", title: "أضفنا نظام تتبع الطلبات المباشر عبر تلجرام", date: "منذ يومين", read: "3 دقائق" },
  { img: blog2, tag: "دليل", title: "أفضل استراتيجيات الوصول لرانك Mythic في ML", date: "منذ أسبوع", read: "5 دقائق" },
  { img: blog3, tag: "عرض", title: "خصومات نهاية الأسبوع على شحن الجواهر", date: "منذ 3 أيام", read: "دقيقتان" },
];

const BlogUpdates = () => (
  <section className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-20">
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      className="flex items-end justify-between mb-10 flex-wrap gap-4"
    >
      <div>
        <span className="inline-block bg-primary/10 border border-primary/20 text-primary text-[11px] font-display font-bold tracking-widest px-3 py-1 rounded-full mb-3">
          آخر التحديثات
        </span>
        <h2 className="font-display text-3xl md:text-4xl font-bold">
          أخبار و <span className="text-primary text-glow">أدلة</span>
        </h2>
      </div>
      <a href="#faq" className="text-primary text-sm font-display font-bold hover:underline flex items-center gap-1">
        كل المقالات
        <ArrowLeft className="h-4 w-4" />
      </a>
    </motion.div>

    <div className="grid md:grid-cols-3 gap-5">
      {posts.map((p, i) => (
        <motion.a
          key={i}
          href="#"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: i * 0.08 }}
          whileHover={{ y: -6 }}
          className="group block overflow-hidden rounded-2xl border border-border/50 bg-card hover:border-primary/40 transition-colors"
        >
          <div className="relative h-48 overflow-hidden">
            <img
              src={p.img}
              alt={p.title}
              loading="lazy"
              width={1024}
              height={1024}
              className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
            <span className="absolute top-3 right-3 bg-primary text-primary-foreground text-[10px] font-display font-bold px-2 py-1 rounded-md shadow-lg">
              {p.tag}
            </span>
          </div>
          <div className="p-5">
            <h3 className="font-display font-bold text-base leading-tight mb-3 group-hover:text-primary transition-colors line-clamp-2">
              {p.title}
            </h3>
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="flex items-center gap-1"><Calendar className="h-3 w-3" />{p.date}</span>
              <span>قراءة {p.read}</span>
            </div>
          </div>
        </motion.a>
      ))}
    </div>
  </section>
);

export default BlogUpdates;
