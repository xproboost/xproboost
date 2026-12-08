import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { CheckCircle2, Copy, MessageCircle, LayoutDashboard, Send, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useCurrency } from "@/hooks/useCurrency";
import Confetti from "@/components/order/Confetti";

const OrderSuccess = () => {
  const [params] = useSearchParams();
  const orderId = params.get("id") ?? "";
  const [order, setOrder] = useState<any>(null);
  const { format } = useCurrency();

  useEffect(() => {
    if (!orderId) return;
    supabase.from("orders").select("*, games(name), services(name)").eq("id", orderId).maybeSingle()
      .then(({ data }) => setOrder(data));
  }, [orderId]);

  const copyId = () => {
    navigator.clipboard.writeText(orderId);
    toast({ title: "تم النسخ", description: "رقم الطلب مُسجَّل في الحافظة" });
  };

  const shortId = orderId ? orderId.slice(0, 8).toUpperCase() : "—";

  return (
    <div dir="rtl" className="relative min-h-screen bg-background circuit-pattern flex items-center justify-center p-4 overflow-hidden">
      <Confetti />

      {/* Ambient glows */}
      <div className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 h-[500px] w-[600px] rounded-full bg-primary/10 blur-[120px]" />
      <div className="pointer-events-none absolute bottom-0 right-0 h-[300px] w-[300px] rounded-full bg-gaming-green/10 blur-[100px]" />

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="relative w-full max-w-lg"
      >
        <Card className="glass-card border-primary/30 overflow-hidden">
          {/* Success burst */}
          <div className="relative flex flex-col items-center pt-12 pb-8 px-6">
            <motion.div
              initial={{ scale: 0, rotate: -180 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: "spring", stiffness: 260, damping: 20, delay: 0.15 }}
              className="relative"
            >
              <div className="absolute inset-0 rounded-full bg-gaming-green/40 blur-2xl scale-150" />
              <div className="relative flex h-24 w-24 items-center justify-center rounded-full bg-gaming-green/20 border-2 border-gaming-green shadow-[0_0_40px_hsl(120_60%_50%/0.5)]">
                <CheckCircle2 className="h-14 w-14 text-gaming-green" />
              </div>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
              className="mt-6 text-3xl font-display font-black text-center"
            >
              تم استلام طلبك <span className="text-primary neon-text">بنجاح</span>
            </motion.h1>
            <p className="mt-2 text-muted-foreground text-center flex items-center gap-1.5 text-sm">
              <Sparkles className="h-4 w-4 text-primary" />
              تم استلام بيانات طلبك. سيبدأ التنفيذ بعد تأكيد الدفع ومراجعة الطلب، ويمكنك متابعة الحالة من حسابك.
            </p>
          </div>

          {/* Order ID chip */}
          <div className="mx-6 mb-6 rounded-2xl border border-primary/30 bg-primary/5 p-5 text-center">
            <p className="text-xs uppercase tracking-widest text-muted-foreground">رقم الطلب</p>
            <div className="mt-2 flex items-center justify-center gap-3">
              <span className="text-2xl font-mono font-black text-primary tracking-wider">#{shortId}</span>
              <Button size="icon" variant="ghost" onClick={copyId} className="h-8 w-8">
                <Copy className="h-4 w-4" />
              </Button>
            </div>
            <p className="text-[11px] text-muted-foreground mt-2">احتفظ بالرقم للمتابعة والدعم</p>
          </div>

          {/* Order summary */}
          {order && (
            <div className="mx-6 mb-6 space-y-2 rounded-xl border border-border/50 bg-background/30 p-4 text-sm">
              {order.games?.name && (
                <div className="flex justify-between"><span className="text-muted-foreground">اللعبة</span><span className="font-medium">{order.games.name}</span></div>
              )}
              {order.services?.name && (
                <div className="flex justify-between"><span className="text-muted-foreground">الخدمة</span><span className="font-medium">{order.services.name}</span></div>
              )}
              <div className="flex justify-between border-t border-border/40 pt-2">
                <span className="text-muted-foreground">السعر النهائي</span>
                <span className="font-display font-black text-lg text-primary">{format(order.final_price ?? 0)}</span>
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="border-t border-border/40 p-6 pb-8 space-y-3">
            <Button asChild size="lg" className="w-full font-display glow-primary text-base">
              <Link to="/client">
                <LayoutDashboard className="h-5 w-5 ml-2" />
                متابعة الطلب في حسابي
              </Link>
            </Button>
            <div className="grid grid-cols-2 gap-3">
              <Button asChild variant="outline" className="w-full">
                <Link to="/client/chat">
                  <MessageCircle className="h-4 w-4 ml-2" />
                  دردشة الدعم
                </Link>
              </Button>
              <Button asChild variant="outline" className="w-full">
                <a href="https://t.me/xproboost" target="_blank" rel="noreferrer">
                  <Send className="h-4 w-4 ml-2" />
                  تلجرام
                </a>
              </Button>
            </div>
          </div>
        </Card>
      </motion.div>
    </div>
  );
};

export default OrderSuccess;
