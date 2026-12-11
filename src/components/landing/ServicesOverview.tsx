import { motion } from "framer-motion";
import { Trophy, Diamond, GraduationCap, Swords, TrendingUp, Gamepad2, ArrowLeft, Sparkles, PackageSearch } from "lucide-react";
import { Button } from "@/components/ui/button";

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
  const scrollToGames = () =>
    document.getElementById("games-showcase")?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <section className="relative z-10 mx-auto max-w-7xl px-4 py-16 sm:px-6 md:py-20">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        className="relative mb-10 overflow-hidden rounded-2xl border border-primary/20 shadow-[0_20px_80px_-20px_hsl(var(--primary)/0.25)] sm:mb-14 sm:rounded-3xl"
      >
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_18%_45%,hsl(var(--primary)/0.22),transparent_55%),linear-gradient(115deg,hsl(var(--background)),hsl(var(--card))_58%,hsl(var(--background)))]" />
        <div className="absolute inset-0 opacity-[0.08]" aria-hidden="true" style={{ backgroundImage: "linear-gradient(hsl(var(--foreground)) 1px, transparent 1px), linear-gradient(90deg, hsl(var(--foreground)) 1px, transparent 1px)", backgroundSize: "34px 34px" }} />
        <div className="relative flex min-h-[190px] flex-col items-center justify-center px-5 py-10 text-center sm:min-h-[230px] sm:px-8">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1.5 backdrop-blur-sm">
            <Sparkles className="h-3.5 w-3.5 text-primary" />
            <span className="font-display text-[10px] font-bold text-primary sm:text-xs">من الكتالوج النشط</span>
          </div>
          <h2 className="mb-2 font-display text-2xl font-black sm:text-4xl md:text-5xl">
            خدمات <span className="text-primary">Xpro BOOST</span>
          </h2>
          <p className="max-w-2xl text-xs leading-7 text-muted-foreground sm:text-sm md:text-base">
            {services.length > 0
              ? "استعرض الخدمات المفعّلة حاليًا، وتعرّف على تفاصيلها قبل إرسال طلبك."
              : "نعرض هنا الخدمات التي تم تفعيلها واعتمادها فقط، مع تفاصيل واضحة قبل الطلب."}
          </p>
        </div>
      </motion.div>

      {services.length > 0 ? (
        <>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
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
                  whileHover={{ y: -5, scale: 1.01 }}
                  whileTap={{ scale: 0.985 }}
                  onClick={onScrollToOrder}
                  aria-label={`انتقل إلى نموذج الطلب لاختيار ${service.name}`}
                  className={`group overflow-hidden rounded-xl border border-border/50 bg-gradient-to-br text-right transition-all hover:border-primary/50 hover:shadow-[0_12px_40px_hsl(var(--primary)/0.14)] ${gradients[i % gradients.length]}`}
                >
                  <div className="p-4 sm:p-6">
                    <div className="mb-2 flex items-center gap-2 sm:mb-3 sm:gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-border/30 bg-background/50 backdrop-blur-sm transition-transform group-hover:rotate-3 group-hover:scale-110 sm:h-11 sm:w-11">
                        <Icon className="h-5 w-5 text-primary" />
                      </div>
                      <h3 className="font-display text-sm font-bold sm:text-lg">{service.name}</h3>
                    </div>
                    <p className="line-clamp-2 text-[11px] leading-relaxed text-muted-foreground sm:text-sm">
                      {service.description?.trim() || "راجع متطلبات الخدمة وتفاصيلها قبل تأكيد الطلب."}
                    </p>
                  </div>
                </motion.button>
              );
            })}
          </div>
          <motion.div initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} className="mt-8 text-center sm:mt-10">
            <Button size="lg" className="glow-primary group px-8 font-display" onClick={onScrollToOrder}>
              ابدأ طلبك
              <ArrowLeft className="mr-2 h-4 w-4 transition-transform group-hover:-translate-x-1" />
            </Button>
          </motion.div>
        </>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="mx-auto max-w-3xl rounded-2xl border border-border/50 bg-card/50 px-5 py-9 text-center shadow-[0_18px_55px_-35px_rgba(0,0,0,0.8)] backdrop-blur sm:px-10 sm:py-12"
        >
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-primary/25 bg-primary/10 text-primary">
            <PackageSearch className="h-7 w-7" />
          </div>
          <h3 className="mb-2 font-display text-lg font-bold sm:text-2xl">لا توجد خدمات مفعّلة حاليًا</h3>
          <p className="mx-auto mb-6 max-w-xl text-xs leading-7 text-muted-foreground sm:text-sm">
            كتالوج الألعاب ظاهر للتصفح، لكن لا توجد خدمات نشطة يمكن طلبها الآن. سنعرض الخيارات هنا تلقائيًا عند تفعيلها من لوحة الإدارة.
          </p>
          <Button variant="outline" size="lg" className="border-primary/30 font-display hover:bg-primary/10" onClick={scrollToGames}>
            استعرض الألعاب المتاحة
            <ArrowLeft className="mr-2 h-4 w-4" />
          </Button>
        </motion.div>
      )}
    </section>
  );
};

export default ServicesOverview;
