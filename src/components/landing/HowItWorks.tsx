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
    desc: "تصفح الألعاب النشطة واختر اللعبة التي تريد خدمتها.",
  },
  {
    num: "2", icon: Star, image: step2Img,
    title: "حدد الخدمة",
    desc: "اختر الخدمة أو الباقة، وراجع تفاصيلها وسعرها قبل المتابعة.",
  },
  {
    num: "3", icon: Coins, image: step3Img,
    title: "أرسل طلبك وتابعه",
    desc: "اتبع تعليمات وسيلة الدفع المتاحة، ثم تابع حالة الطلب من حسابك.",
  },
];

const HowItWorks = () => (
  <section className="relative z-10 mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-24">
    <motion.div
      initial={{ opacity: 0 }}
      whileInView={{ opacity: 1 }}
      viewport={{ once: true }}
      className="mb-12 text-center"
    >
      <h2 className="mb-3 font-display text-3xl font-bold md:text-5xl">
        كيف <span className="text-primary text-glow">تطلب</span>؟
      </h2>
      <p className="text-sm text-muted-foreground sm:text-base">
        خطوات واضحة من اختيار اللعبة إلى متابعة الطلب
      </p>
    </motion.div>

    <div className="relative grid grid-cols-1 gap-5 sm:gap-6 md:grid-cols-3">
      <div className="absolute left-[12%] right-[12%] top-1/2 -z-10 hidden h-px bg-gradient-to-r from-transparent via-primary/40 to-transparent md:block" />

      {steps.map((s, i) => (
        <motion.div
          key={s.num}
          custom={i}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-50px" }}
          variants={fadeUp}
          className="group relative overflow-hidden rounded-2xl border border-border/40 bg-card transition-all duration-500 hover:-translate-y-1 hover:border-primary/50 hover:shadow-[0_12px_40px_hsl(var(--primary)/0.25)]"
        >
          <div className="relative aspect-square overflow-hidden">
            <img
              src={s.image}
              alt={s.title}
              width={1024}
              height={1024}
              loading="lazy"
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-110"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-card via-card/50 to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-br from-transparent via-transparent to-primary/15 opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
            <div className="absolute right-3 top-3 flex items-center gap-2">
              <div className="relative flex h-11 w-11 items-center justify-center rounded-xl border border-primary/40 bg-background/85 shadow-[0_4px_20px_hsl(var(--primary)/0.35)] backdrop-blur-md">
                <span className="font-display text-xl font-bold text-primary text-glow">{s.num}</span>
                <div className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-background">
                  <CheckCircle className="h-4 w-4 text-emerald-500" />
                </div>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-border/40 bg-background/85 backdrop-blur-md">
                <s.icon className="h-5 w-5 text-primary" />
              </div>
            </div>
          </div>
          <div className="border-t border-border/30 bg-card/80 p-4 text-center backdrop-blur-sm sm:p-5">
            <h3 className="mb-1.5 font-display text-lg font-bold sm:text-xl">{s.title}</h3>
            <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">{s.desc}</p>
          </div>
        </motion.div>
      ))}
    </div>
  </section>
);

export default HowItWorks;
