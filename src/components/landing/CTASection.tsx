import { motion } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

interface CTASectionProps {
  onScrollToOrder: () => void;
}

const CTASection = ({ onScrollToOrder }: CTASectionProps) => (
  <section className="relative z-10 max-w-4xl mx-auto px-6 py-16 text-center">
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      whileInView={{ opacity: 1, scale: 1 }}
      viewport={{ once: true }}
      className="glass-card rounded-2xl p-8 md:p-12 border-glow"
    >
      <h2 className="font-display text-2xl md:text-4xl font-bold mb-3">
        جاهز تبدأ <span className="text-primary text-glow">رحلتك</span>؟
      </h2>
      <p className="text-muted-foreground mb-6 max-w-lg mx-auto text-sm md:text-base">
        انضم لآلاف اللاعبين. اطلب الآن مباشرة أو سجّل حساب لتتابع طلباتك
        وتكسب مكافآت.
      </p>
      <div className="flex flex-col sm:flex-row gap-3 justify-center">
        <Button
          size="lg"
          className="glow-red-intense font-display text-lg px-10 py-6 gradient-gaming"
          onClick={onScrollToOrder}
        >
          اطلب الآن
          <ArrowLeft className="h-5 w-5 mr-2" />
        </Button>
        <Button
          size="lg"
          variant="outline"
          className="border-primary/30 hover:bg-primary/10 font-display text-lg px-10 py-6"
          asChild
        >
          <Link to="/login?tab=register">سجّل حساب مجاناً</Link>
        </Button>
      </div>
    </motion.div>
  </section>
);

export default CTASection;
