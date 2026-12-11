import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { CreditCard, Info } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { getPaymentIcon } from "@/lib/paymentIcons";

interface PaymentMethod {
  id: string;
  name: string;
  name_ar: string;
  icon: string | null;
  type: string | null;
}

interface PaymentMethodsBarProps { catalogRevision: number; }

const PaymentMethodsBar = ({ catalogRevision }: PaymentMethodsBarProps) => {
  const [methods, setMethods] = useState<PaymentMethod[]>([]);

  useEffect(() => {
    let active = true;
    const loadMethods = async () => {
      const { data, error } = await supabase.rpc("get_public_payment_methods");
      if (!active || error || !data) return;
      setMethods((data as PaymentMethod[]).filter((method) => Boolean(method.id && (method.name_ar || method.name))));
    };

    void loadMethods();
    return () => { active = false; };
  }, [catalogRevision]);

  if (methods.length === 0) return null;

  return (
    <section className="relative z-10 px-4 py-12 sm:px-6 sm:py-16" aria-labelledby="payment-methods-title">
      <div className="mx-auto max-w-6xl">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="mb-8 text-center"
        >
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/5 px-3 py-1">
            <CreditCard className="h-3.5 w-3.5 text-primary" />
            <span className="text-xs font-bold text-primary">وسائل الدفع المفعّلة</span>
          </div>
          <h2 id="payment-methods-title" className="mb-2 font-display text-2xl font-black text-foreground sm:text-3xl md:text-4xl">
            طرق الدفع <span className="text-primary text-glow">المتاحة</span>
          </h2>
          <p className="mx-auto max-w-xl text-sm text-muted-foreground">
            تُعرض هنا الوسائل المفعّلة حالياً في النظام، وتظهر تعليمات كل وسيلة داخل خطوة الدفع.
          </p>
        </motion.div>

        <div className="glass-card rounded-2xl border-primary/10 p-5 sm:p-8">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 sm:gap-4">
            {methods.map((method, index) => {
              const icon = getPaymentIcon({
                name_ar: method.name_ar,
                name_en: method.name,
                method_type: method.type,
              });

              return (
                <motion.div
                  key={method.id}
                  initial={{ opacity: 0, y: 14, scale: 0.96 }}
                  whileInView={{ opacity: 1, y: 0, scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ delay: index * 0.05, duration: 0.35 }}
                  className="group flex min-w-0 flex-col items-center gap-2 rounded-xl border border-border/40 bg-background/40 p-4 text-center transition-colors hover:border-primary/40 hover:bg-primary/5"
                >
                  <div className="flex h-12 w-12 items-center justify-center sm:h-14 sm:w-14">
                    {icon ? (
                      <img
                        src={icon}
                        alt=""
                        aria-hidden="true"
                        width={56}
                        height={56}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-contain transition-transform group-hover:scale-110"
                      />
                    ) : (
                      <span className="text-3xl" aria-hidden="true">{method.icon || "💳"}</span>
                    )}
                  </div>
                  <span className="line-clamp-2 text-xs font-bold text-foreground sm:text-sm">
                    {method.name_ar || method.name}
                  </span>
                </motion.div>
              );
            })}
          </div>

          <div className="mt-5 flex items-center justify-center gap-2 border-t border-border/30 pt-5 text-center text-xs text-muted-foreground">
            <Info className="h-4 w-4 shrink-0 text-primary" />
            راجع اسم المستفيد والتعليمات الظاهرة قبل تنفيذ أي تحويل.
          </div>
        </div>
      </div>
    </section>
  );
};

export default PaymentMethodsBar;
