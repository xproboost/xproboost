import { motion } from "framer-motion";
import {
  Gamepad2, Calculator, SlidersHorizontal, Ticket, CreditCard,
  UserRound, ClipboardList, MessageCircle,
} from "lucide-react";
import featuresBg from "@/assets/sections/features-bg.jpg";
import boosterPro from "@/assets/sections/booster-pro.jpg";

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.06, duration: 0.45, ease: "easeOut" as const },
  }),
};

const featureItems = [
  { icon: Gamepad2, title: "كتالوج نشط", desc: "الألعاب والخدمات المعروضة تعتمد على العناصر المفعّلة حالياً.", gradient: "from-blue-500/20 to-cyan-500/5" },
  { icon: Calculator, title: "سعر قبل التأكيد", desc: "راجع السعر النهائي بعد اختيار الخدمة والكمية والإضافات.", gradient: "from-green-500/20 to-emerald-500/5" },
  { icon: SlidersHorizontal, title: "حدود كمية واضحة", desc: "تتغير حدود الكمية وفق شروط كل خدمة.", gradient: "from-purple-500/20 to-violet-500/5" },
  { icon: Ticket, title: "التحقق من الكوبون", desc: "يتم فحص صلاحية الكوبون وشروطه قبل تطبيق الخصم.", gradient: "from-pink-500/20 to-rose-500/5" },
  { icon: CreditCard, title: "وسائل دفع نشطة", desc: "اختر من وسائل الدفع الظاهرة في خطوة الدفع.", gradient: "from-yellow-500/20 to-amber-500/5" },
  { icon: UserRound, title: "طلب كضيف أو حساب", desc: "يمكنك استخدام نموذج الطلب السريع أو تسجيل الدخول.", gradient: "from-indigo-500/20 to-blue-500/5" },
  { icon: ClipboardList, title: "متابعة الطلب", desc: "احتفظ برقم الطلب، وتابع الحالة من لوحة العميل عند تسجيل الدخول.", gradient: "from-teal-500/20 to-cyan-500/5" },
  { icon: MessageCircle, title: "قنوات المساعدة", desc: "استخدم قنوات التواصل المعروضة في الموقع عند الحاجة.", gradient: "from-orange-500/20 to-amber-500/5" },
];

const FeaturesSection = () => (
  <section id="features" className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-16 md:py-20">
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      className="relative grid md:grid-cols-2 gap-0 rounded-2xl sm:rounded-3xl overflow-hidden border border-primary/20 mb-10 sm:mb-14 shadow-[0_20px_60px_-20px_hsl(var(--primary)/0.35)]"
    >
      <div className="relative h-56 sm:h-64 md:h-auto md:min-h-[320px] order-2 md:order-1">
        <img
          src={boosterPro}
          alt="صورة توضيحية لأجواء اللعب"
          loading="lazy"
          decoding="async"
          width={1024}
          height={1024}
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-l from-card via-card/30 to-transparent md:hidden" />
        <div className="absolute inset-0 hidden md:block bg-gradient-to-l from-card via-transparent to-transparent" />
      </div>
      <div className="relative p-5 sm:p-8 md:p-12 bg-card flex flex-col justify-center order-1 md:order-2 text-center md:text-right">
        <img src={featuresBg} alt="" aria-hidden loading="lazy" className="absolute inset-0 w-full h-full object-cover opacity-[0.06] pointer-events-none" />
        <div className="relative">
          <span className="inline-block px-3 py-1 rounded-full bg-primary/15 border border-primary/30 text-[10px] sm:text-xs font-bold text-primary font-display mb-2 sm:mb-3">
            معلومات واضحة قبل الطلب
          </span>
          <h2 className="font-display text-2xl sm:text-3xl md:text-4xl font-bold mb-2 sm:mb-3 leading-tight">
            تجربة طلب <span className="text-primary text-glow">أوضح</span>
          </h2>
          <p className="text-muted-foreground text-xs sm:text-sm md:text-base leading-relaxed">
            استعرض الكتالوج، اختر الخدمة المناسبة، ثم راجع السعر النهائي ووسيلة الدفع المتاحة قبل إنشاء الطلب.
          </p>
        </div>
      </div>
    </motion.div>

    <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      {featureItems.map((feature, i) => (
        <motion.div
          key={feature.title}
          custom={i}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          variants={fadeUp}
          whileHover={{ y: -5, scale: 1.01 }}
          className={`glass-card rounded-xl p-4 sm:p-5 text-center border-glow group cursor-default bg-gradient-to-br ${feature.gradient}`}
        >
          <div className="mx-auto mb-2 sm:mb-3 flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-xl bg-primary/10 group-hover:bg-primary/20 group-hover:scale-110 transition-all duration-300">
            <feature.icon className="h-5 w-5 sm:h-6 sm:w-6 text-primary" />
          </div>
          <h3 className="font-display text-sm sm:text-lg font-bold mb-1">{feature.title}</h3>
          <p className="text-muted-foreground text-[11px] sm:text-sm leading-relaxed">{feature.desc}</p>
        </motion.div>
      ))}
    </div>
  </section>
);

export default FeaturesSection;
