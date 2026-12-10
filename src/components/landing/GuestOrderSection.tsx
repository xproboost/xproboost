import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { LogIn, ShoppingCart, UserPlus } from "lucide-react";

const GuestOrderSection = () => {
  const { user } = useAuth();

  return (
    <section id="order" className="relative z-10 mx-auto max-w-4xl px-6 py-20">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        className="glass-card border-glow rounded-2xl p-8 text-center md:p-12"
      >
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-primary/30 bg-primary/10">
          <ShoppingCart className="h-8 w-8 text-primary" />
        </div>
        <h2 className="mb-3 font-display text-3xl font-bold md:text-4xl">
          ابدأ طلبك من حساب Xpro BOOST الموحد
        </h2>
        <p className="mx-auto mb-7 max-w-2xl text-muted-foreground">
          جميع الطلبات والدفع والمتابعة مرتبطة بحساب واحد على الموقع وTelegram وDiscord.
          سجّل الدخول أولًا حتى لا تضيع طلباتك أو تنشأ حسابات تجريبية غير مرتبطة.
        </p>
        {user ? (
          <Button asChild size="lg" className="glow-primary">
            <Link to="/client/order">
              <ShoppingCart className="ml-2 h-5 w-5" />
              إنشاء طلب جديد
            </Link>
          </Button>
        ) : (
          <div className="flex flex-col justify-center gap-3 sm:flex-row">
            <Button asChild size="lg" className="glow-primary">
              <Link to="/login?tab=register">
                <UserPlus className="ml-2 h-5 w-5" />
                إنشاء حساب موحد
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link to="/login">
                <LogIn className="ml-2 h-5 w-5" />
                تسجيل الدخول
              </Link>
            </Button>
          </div>
        )}
      </motion.div>
    </section>
  );
};

export default GuestOrderSection;
