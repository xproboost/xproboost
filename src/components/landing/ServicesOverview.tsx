import { motion } from "framer-motion";
import { Trophy, Diamond, GraduationCap, Swords, TrendingUp, Gamepad2, ArrowLeft, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import servicesHero from "@/assets/sections/services-hero.jpg";

type ServicePreview = { id: string; name: string; description: string | null };

interface ServicesOverviewProps {
  services: ServicePreview[];
  onScrollToOrder: () => void;
}

const gradients = [
  "from-yellow-500/20 to-yellow-600/5",
  "from-blue-500/20 to-blue-600/5",
  "from-green-500/20 to-green-600/5",
  "from-red-500/20 to-red-600/5",
  "from-purple-500/20 to-purple-600/5",
  "from-amber-500/20 to-amber-600/5",
];

function getServiceIcon(name: string) {
  const value = name.toLowerCase();
  if (/rank|رتب|رانك/.test(value)) return Trophy;
  if (/top.?up|شحن|جواهر|عملات|uc/.test(value)) return Diamond;
  if (/coach|تدريب|تعليم/.test(value)) return GraduationCap;
  if (/trophy|كؤوس|تحدي|battle/.test(value)) return Swords;
  if (/level|مستوى|تقدم/.test(value)) return TrendingUp;
  return Gamepad2;
}

const ServicesOverview = ({ services, onScrollToOrder }: ServicesOverviewProps) => {
  if (services.length === 0) return null;

  return (
    <section className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-16 md:py-20">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        className="relative mb-10 sm:mb-14 rounded-2xl sm:rounded-3xl overflow-hidden border border-primary/20 shadow-[0_20px_80px_-20px_hsl(var(--primary)/0.4)]"
      >
        <img
          src={servicesHero}
          alt="صورة توضيحية لخدمات الألعاب"
          loading="lazy"
          decoding="async"
          width={1920}
          height={1080}
          className="w-full h-44 sm:h-64 md:h-80 object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/70 to-background/20" />
        <div className="absolute inset-0 bg-gradient-to-l from-background/80 via-transparent to-transparent" />
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/15 border border-primary/30 backdrop-blur-sm mb-2 sm:mb-3">
            <Sparkles className="h-3 w-3 text-primary" />
            <span className="text-[10px] sm:text-xs font-bold text-primary font-display">من الكتالوج النشط</span>
          </div>
          <h2 className="font-display text-2xl sm:text-4xl md:text-5xl font-bold mb-1 sm:mb-2 drop-shadow-2xl">
            الخدمات <span className="text-primary text-glow-strong">المتاحة حالياً</span>
          </h2>
          <p className="text-muted-foreground text-xs sm:text-sm md:text-base max-w-xl">
            استعرض الخيارات المفعّلة، ثم افتح اللعبة لمراجعة التفاصيل والسعر قبل الطلب
          </p>
        </div>
      </motion.div>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
        {services.map((service, i) => {
          const Icon = getServiceIcon(service.name);
          return (
            <motion.button
              key={service.id}
              type="button"
              custom={i}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.06, duration: 0.4 }}
              whileHover={{ y: -6, scale: 1.01 }}
              whileTap={{ scale: 0.985 }}
              onClick={onScrollToOrder}
              aria-label={`انتقل إلى نموذج الطلب لاختيار ${service.name}`}
              className={`text-right glass-card rounded-xl overflow-hidden border-glow group bg-gradient-to-br ${gradients[i % gradients.length]}`}
            >
              <div className="p-4 sm:p-6">
                <div className="flex items-center gap-2 sm:gap-3 mb-2 sm:mb-3">
                  <div className="flex h-9 w-9 sm:h-11 sm:w-11 items-center justify-center rounded-xl bg-background/50 backdrop-blur-sm border border-border/30 group-hover:scale-110 group-hover:rotate-3 transition-transform">
                    <Icon className="h-5 w-5 text-primary" />
                  </div>
                  <h3 className="font-display text-sm sm:text-lg font-bold">{service.name}</h3>
                </div>
                <p className="text-muted-foreground text-[11px] sm:text-sm leading-relaxed line-clamp-2">
                  {service.description?.trim() || "افتح صفحة اللعبة لمراجعة متطلبات الخدمة وسعرها الأساسي."}
                </p>
              </div>
            </motion.button>
          );
        })}
      </div>

      <motion.div
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true }}
        className="text-center mt-8 sm:mt-10"
      >
        <Button size="lg" className="glow-primary font-display px-8 group" onClick={onScrollToOrder}>
          تصفّح الألعاب والخدمات
          <ArrowLeft className="h-4 w-4 mr-2 group-hover:-translate-x-1 transition-transform" />
        </Button>
      </motion.div>
    </section>
  );
};

export default ServicesOverview;
