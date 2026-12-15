import { motion } from "framer-motion";
import { ArrowLeft, ShieldCheck, Zap, Headphones, Send, Sparkles, Gamepad2, CheckCircle2 } from "lucide-react";
import { getGameBanner } from "@/lib/gameImages";

interface HeroSectionProps {
  gameNames: string[];
  activeServiceCount: number | null;
  onScrollToOrder: () => void;
}

const cardPositions = [
  "left-[22%] top-[10%] z-20 h-[76%] w-[55%] -rotate-3 sm:left-[24%] sm:w-[52%]",
  "left-[55%] top-[1%] z-10 h-[48%] w-[35%] rotate-[7deg] sm:left-[58%] sm:w-[32%]",
  "left-[1%] bottom-[2%] z-30 h-[43%] w-[39%] -rotate-[8deg] sm:left-[3%] sm:w-[36%]",
];

const HeroSection = ({ gameNames, activeServiceCount, onScrollToOrder }: HeroSectionProps) => {
  const featuredGames = gameNames.slice(0, 3);
  const scrollToGames = () =>
    document.getElementById("games-showcase")?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <section className="relative isolate overflow-hidden px-4 pb-16 pt-10 sm:px-6 sm:pb-24 sm:pt-14 lg:min-h-[680px] lg:pt-16">
      <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden="true">
        <div className="absolute -right-40 top-0 h-[34rem] w-[34rem] rounded-full bg-primary/10 blur-[150px]" />
        <div className="absolute -left-36 top-24 h-[32rem] w-[32rem] rounded-full bg-red-950/35 blur-[145px]" />
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/25 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-background to-transparent" />
      </div>

      <div className="mx-auto grid max-w-7xl items-center gap-10 lg:grid-cols-[1fr_1fr] lg:gap-12">
        <div className="relative z-10 text-center lg:text-right">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="mb-6 inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/[0.08] px-4 py-2 text-xs font-bold text-primary shadow-[0_0_32px_-16px_hsl(var(--primary)/0.65)] sm:text-sm"
          >
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
            </span>
            XPRO BOOST · خدمات الألعاب
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.06, duration: 0.55 }}
            className="mx-auto mb-6 max-w-2xl font-display text-[2.7rem] font-black leading-[1.22] tracking-tight text-foreground sm:text-6xl md:text-7xl lg:mx-0 lg:text-[5.15rem]"
          >
            عزّز مستواك
            <br />
            <span className="bg-gradient-to-l from-primary via-red-500 to-rose-400 bg-clip-text text-transparent">
              في ألعابك المفضلة
            </span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.13, duration: 0.55 }}
            className="mx-auto mb-8 max-w-xl text-sm leading-8 text-white/55 sm:text-base lg:mx-0 lg:text-lg"
          >
            كل اللي تحتاجه لتطوير تجربتك في الألعاب، في مكان واحد. اختار لعبتك وخدمتك، راجع التفاصيل والسعر بوضوح، وقدّم طلبك وتابع كل تحديث من حسابك.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.5 }}
            className="mb-8 flex flex-col justify-center gap-3 sm:flex-row lg:justify-start"
          >
            <button
              onClick={onScrollToOrder}
              className="group inline-flex min-h-14 items-center justify-center gap-3 rounded-2xl bg-primary px-9 py-4 font-display text-base font-black text-primary-foreground shadow-[0_18px_55px_-20px_hsl(var(--primary)/0.85)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_24px_65px_-18px_hsl(var(--primary)/0.7)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 active:scale-[0.98]"
            >
              اطلب الآن
              <ArrowLeft className="h-5 w-5 transition-transform group-hover:-translate-x-1" />
            </button>
            <a
              href="https://t.me/XPROBOOSTBOT"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/[0.035] px-8 py-4 text-sm font-bold text-white/85 backdrop-blur transition hover:border-primary/40 hover:bg-white/[0.07] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Send className="h-4 w-4 text-primary" />
              تواصل عبر تيليجرام
            </a>
          </motion.div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.28, duration: 0.55 }}
            className="flex flex-wrap items-center justify-center gap-x-5 gap-y-3 text-xs font-semibold text-white/55 lg:justify-start sm:text-sm"
          >
            <span className="inline-flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-emerald-400" /> تفاصيل واضحة قبل الطلب</span>
            <span className="inline-flex items-center gap-2"><Zap className="h-4 w-4 text-primary" /> طلب بخطوات بسيطة</span>
            <span className="inline-flex items-center gap-2"><Headphones className="h-4 w-4 text-white/65" /> متابعة ومساعدة</span>
          </motion.div>

          <motion.dl
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.34, duration: 0.5 }}
            className="mx-auto mt-9 grid max-w-xl grid-cols-2 gap-3 border-t border-white/[0.08] pt-6 lg:mx-0"
            aria-label="إحصاءات الكتالوج النشط"
          >
            <div className="flex items-center justify-center gap-3 text-center sm:justify-start">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><Gamepad2 className="h-5 w-5" /></span>
              <div className="text-right">
                <dt className="text-[11px] font-semibold text-white/40">ألعاب متاحة</dt>
                <dd className="font-display text-xl font-black text-white tabular-nums">{gameNames.length}</dd>
              </div>
            </div>
            <div className="flex items-center justify-center gap-3 text-center sm:justify-start">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400"><CheckCircle2 className="h-5 w-5" /></span>
              <div className="text-right">
                <dt className="text-[11px] font-semibold text-white/40">خدمات مفعّلة</dt>
                <dd className="font-display text-xl font-black text-white tabular-nums">{activeServiceCount ?? "—"}</dd>
              </div>
            </div>
          </motion.dl>

          <div className="mx-auto mt-6 grid max-w-xl grid-cols-3 gap-2 lg:mx-0" aria-label="مميزات تجربة Xpro Boost">
            <div className="rounded-2xl border border-white/10 bg-white/[0.035] px-3 py-3 text-center backdrop-blur">
              <ShieldCheck className="mx-auto mb-2 h-5 w-5 text-emerald-400" />
              <p className="text-[10px] font-extrabold text-white sm:text-xs">تفاصيل واضحة</p>
              <p className="mt-1 text-[9px] text-white/45 sm:text-[10px]">قبل تأكيد الطلب</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.035] px-3 py-3 text-center backdrop-blur">
              <Zap className="mx-auto mb-2 h-5 w-5 text-primary" />
              <p className="text-[10px] font-extrabold text-white sm:text-xs">طلب منظم</p>
              <p className="mt-1 text-[9px] text-white/45 sm:text-[10px]">خطوات سهلة</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.035] px-3 py-3 text-center backdrop-blur">
              <Headphones className="mx-auto mb-2 h-5 w-5 text-sky-400" />
              <p className="text-[10px] font-extrabold text-white sm:text-xs">متابعة ودعم</p>
              <p className="mt-1 text-[9px] text-white/45 sm:text-[10px]">من حسابك</p>
            </div>
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 18 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ delay: 0.1, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="relative mx-auto h-[390px] w-full max-w-[610px] sm:h-[510px] lg:h-[570px]"
          aria-label="الألعاب المتاحة"
        >
          <div className="absolute inset-[8%] rounded-full bg-red-950/45 blur-[85px]" aria-hidden="true" />
          <div className="absolute inset-x-[10%] bottom-[8%] h-[55%] rounded-full bg-primary/10 blur-[80px]" aria-hidden="true" />
          <div className="absolute inset-x-[8%] top-[12%] h-[76%] rounded-[3rem] border border-white/[0.035] bg-gradient-to-br from-white/[0.035] via-transparent to-primary/[0.06]" aria-hidden="true" />

          {featuredGames.map((name, index) => (
            <motion.button
              key={name}
              type="button"
              onClick={scrollToGames}
              aria-label={`استعرض لعبة ${name}`}
              initial={{ opacity: 0, y: 24, rotate: index === 1 ? 7 : index === 2 ? -8 : -3 }}
              animate={{ opacity: 1, y: 0, rotate: index === 1 ? 7 : index === 2 ? -8 : -3 }}
              transition={{ delay: 0.18 + index * 0.1, duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
              className={`absolute overflow-hidden rounded-[1.35rem] border border-white/15 bg-[#111116] text-right shadow-[0_28px_80px_-28px_rgba(0,0,0,0.95)] transition duration-300 hover:z-40 hover:scale-[1.035] hover:border-primary/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:rounded-[1.8rem] ${cardPositions[index]}`}
            >
              <img
                src={getGameBanner(name)}
                alt=""
                loading={index === 0 ? "eager" : "lazy"}
                decoding="async"
                className="absolute inset-0 h-full w-full object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black via-black/35 to-black/5" />
              <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2 sm:inset-x-4 sm:top-4">
                {index === 0 ? (
                  <span className="rounded-md bg-primary px-2 py-1 text-[8px] font-black tracking-[0.12em] text-white sm:text-[10px]">XPRO BOOST</span>
                ) : <span />}
                <span className="rounded-full border border-white/20 bg-black/35 px-2 py-1 text-[8px] font-bold text-white/85 backdrop-blur sm:text-[10px]">كتالوج الألعاب</span>
              </div>
              <div className="absolute inset-x-3 bottom-3 sm:inset-x-4 sm:bottom-5">
                <p className="mb-1 text-[9px] font-bold text-primary sm:text-[10px]">اللعبة متاحة في الكتالوج</p>
                <h2 className="line-clamp-2 font-display text-sm font-black leading-tight text-white sm:text-xl">{name}</h2>
              </div>
            </motion.button>
          ))}

          {featuredGames.length === 0 && (
            <div className="absolute inset-x-[12%] top-[18%] flex h-[64%] items-center justify-center rounded-[2rem] border border-white/10 bg-white/[0.03] p-8 text-center backdrop-blur">
              <div>
                <Gamepad2 className="mx-auto mb-4 h-12 w-12 text-primary/80" />
                <p className="font-display text-xl font-bold text-white">كتالوج الألعاب</p>
                <p className="mt-2 text-sm leading-7 text-white/55">ستظهر الألعاب هنا عند تفعيلها في الكتالوج.</p>
              </div>
            </div>
          )}

          <div className="absolute bottom-[1%] right-[7%] z-40 inline-flex items-center gap-3 rounded-2xl border border-white/10 bg-[#f7f7f8] px-4 py-3 text-[#16161b] shadow-[0_18px_50px_-18px_rgba(0,0,0,0.8)] sm:right-[9%] sm:px-5">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-white"><Zap className="h-5 w-5 fill-current" /></span>
            <span className="text-right">
              <span className="block text-xs font-black">ابدأ من هنا</span>
              <span className="block text-[9px] text-black/45">اختر لعبتك ثم اطلب</span>
            </span>
          </div>

          <div className="absolute right-[4%] top-[7%] z-40 hidden items-center gap-2 rounded-full border border-primary/25 bg-[#12090c]/85 px-4 py-2 text-xs font-bold text-primary shadow-[0_0_30px_-12px_hsl(var(--primary)/0.7)] backdrop-blur sm:inline-flex">
            <Sparkles className="h-3.5 w-3.5" /> ألعابك المفضلة في مكان واحد
          </div>
        </motion.div>
      </div>
    </section>
  );
};

export default HeroSection;
