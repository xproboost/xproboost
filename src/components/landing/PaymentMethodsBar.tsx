import { motion } from "framer-motion";
import { ShieldCheck, Lock, CheckCircle2 } from "lucide-react";
import instapay from "@/assets/payments/instapay.png";
import vodafoneCash from "@/assets/payments/vodafone-cash.png";
import etisalatCash from "@/assets/payments/etisalat-cash.png";
import usdt from "@/assets/payments/usdt.png";
import wallet from "@/assets/payments/wallet.png";

const METHODS = [
  { name: "InstaPay", src: instapay, note: "تحويل فوري" },
  { name: "Vodafone Cash", src: vodafoneCash, note: "محفظة إلكترونية" },
  { name: "Etisalat Cash", src: etisalatCash, note: "محفظة إلكترونية" },
  { name: "USDT — Crypto", src: usdt, note: "TRC20 / BEP20" },
  { name: "رصيد المحفظة", src: wallet, note: "خصم فوري" },
];

const PaymentMethodsBar = () => (
  <section className="relative z-10 py-12 sm:py-16 px-4 sm:px-6">
    <div className="max-w-6xl mx-auto">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        className="text-center mb-8"
      >
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-primary/30 bg-primary/5 mb-4">
          <Lock className="h-3.5 w-3.5 text-primary" />
          <span className="text-xs font-bold text-primary uppercase tracking-wider">دفع آمن</span>
        </div>
        <h2 className="text-2xl sm:text-3xl md:text-4xl font-display font-black text-foreground mb-2">
          طرق الدفع <span className="text-primary text-glow">المدعومة</span>
        </h2>
        <p className="text-muted-foreground text-sm max-w-xl mx-auto">
          ادفع بالطريقة التي تناسبك — كل المعاملات مشفّرة ومحميّة
        </p>
      </motion.div>

      <div className="glass-card rounded-2xl p-6 sm:p-8 border-primary/10">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
          {METHODS.map((m, i) => (
            <motion.div
              key={m.name}
              initial={{ opacity: 0, scale: 0.9 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.05 }}
              className="group relative flex flex-col items-center gap-2 p-4 rounded-xl border border-border/40 bg-background/40 hover:border-primary/40 hover:bg-primary/5 transition-all"
            >
              <img
                src={m.src}
                alt={m.name}
                loading="lazy"
                className="h-12 w-12 sm:h-14 sm:w-14 object-contain transition-transform group-hover:scale-110"
              />
              <div className="text-center">
                <div className="text-xs sm:text-sm font-bold text-foreground line-clamp-1">{m.name}</div>
                <div className="text-[10px] text-muted-foreground">{m.note}</div>
              </div>
              <CheckCircle2 className="absolute top-2 left-2 h-3.5 w-3.5 text-gaming-green opacity-70" />
            </motion.div>
          ))}
        </div>

        <div className="mt-6 pt-6 border-t border-border/30 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-gaming-green" /> تشفير SSL
          </div>
          <div className="flex items-center gap-1.5">
            <Lock className="h-4 w-4 text-gaming-green" /> بيانات محمية
          </div>
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-gaming-green" /> استرداد مضمون
          </div>
        </div>
      </div>
    </div>
  </section>
);

export default PaymentMethodsBar;
