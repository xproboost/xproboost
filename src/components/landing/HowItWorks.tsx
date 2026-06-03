import { motion } from "framer-motion";
import { Gamepad2, Star, Coins, CheckCircle } from "lucide-react";
import step1Img from "@/assets/how-it-works/step-1-choose-game.jpg";
import step2Img from "@/assets/how-it-works/step-2-pick-service.jpg";
import step3Img from "@/assets/how-it-works/step-3-pay-receive.jpg";

const fadeUp = {
  hidden: { opacity: 0, y: 30 },
  visible: (i: number) => ({
    opacity: 1, y: 0,
    transition: { delay: i * 0.15, duration: 0.5, ease: "easeOut" as const },
  }),
};

const steps = [
  {
    num: "1", icon: Gamepad2, image: step1Img,
    title: "اختر لعبتك",
    desc: "تصفح قائمة الألعاب المدعومة واختر اللعبة",
  },
  {
    num: "2", icon: Star, image: step2Img,
    title: "حدد الخدمة",
    desc: "تعزيز، شحن، تدريب، أو أي خدمة أخرى",
  },
  {
    num: "3", icon: Coins, image: step3Img,
    title: "ادفع واستلم",
    desc: "ادفع بطريقتك المفضلة واستلم فوراً!",
  },
];

const HowItWorks = () => (
  <section className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 py-16 md:py-24">
    <motion.div
      initial={{ opacity: 0 }}
      whileInView={{ opacity: 1 }}
      viewport={{ once: true }}
      className="text-center mb-12"
    >
      <h2 className="font-display text-3xl md:text-5xl font-bold mb-3">
        كيف <span className="text-primary text-glow">تطلب</span>؟
      </h2>
      <p className="text-muted-foreground text-sm sm:text-base">
        ثلاث خطوات بسيطة فقط — بدون تعقيد
      </p>
    </motion.div>

    <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6 relative">
      {/* Connector line - desktop only */}
      <div className="hidden md:block absolute top-1/2 left-[12%] right-[12%] h-px bg-gradient-to-r from-transparent via-primary/40 to-transparent -z-10" />

      {steps.map((s, i) => (
        <motion.div
          key={s.num}
          custom={i}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-50px" }}
          variants={fadeUp}
          className="group relative rounded-2xl overflow-hidden border border-border/40 bg-card hover:border-primary/50 transition-all duration-500 hover:-translate-y-1 hover:shadow-[0_12px_40px_hsl(var(--primary)/0.25)]"
        >
          {/* Cinematic AI image */}
          <div className="relative aspect-square overflow-hidden">
            <img
              src={s.image}
              alt={s.title}
              width={1024}
              height={1024}
              loading="lazy"
              decoding="async"
              className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-card via-card/50 to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-br from-transparent via-transparent to-primary/15 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />

            {/* Step number badge */}
            <div className="absolute top-3 right-3 flex items-center gap-2">
              <div className="relative flex h-11 w-11 items-center justify-center rounded-xl bg-background/85 backdrop-blur-md border border-primary/40 shadow-[0_4px_20px_hsl(var(--primary)/0.35)]">
                <span className="font-display text-xl font-bold text-primary text-glow">
                  {s.num}
                </span>
                <div className="absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full bg-background flex items-center justify-center">
                  <CheckCircle className="h-4 w-4 text-emerald-500" />
                </div>
              </div>
              <div className="h-10 w-10 rounded-xl bg-background/85 backdrop-blur-md border border-border/40 flex items-center justify-center">
                <s.icon className="h-5 w-5 text-primary" />
              </div>
            </div>
          </div>

          {/* Text content */}
          <div className="p-4 sm:p-5 border-t border-border/30 bg-card/80 backdrop-blur-sm text-center">
            <h3 className="font-display text-lg sm:text-xl font-bold mb-1.5">{s.title}</h3>
            <p className="text-muted-foreground text-xs sm:text-sm leading-relaxed">{s.desc}</p>
          </div>
        </motion.div>
      ))}
    </div>
  </section>
);

export default HowItWorks;
