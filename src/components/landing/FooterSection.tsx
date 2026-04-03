import { Link } from "react-router-dom";
import { Heart } from "lucide-react";
import xproLogo from "@/assets/xpro-logo.png";

interface FooterSectionProps {
  onScrollToOrder: () => void;
}

const FooterSection = ({ onScrollToOrder }: FooterSectionProps) => (
  <footer className="relative z-10 border-t border-border/30">
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mb-8">
        <div className="col-span-2 md:col-span-1">
          <img src={xproLogo} alt="XproBOOST" className="h-10 w-auto mb-3 opacity-80" loading="lazy" />
          <p className="text-muted-foreground text-xs sm:text-sm leading-relaxed">
            أفضل منصة لتعزيز وشحن الألعاب في الشرق الأوسط. سريع، آمن، وموثوق.
          </p>
        </div>
        <div>
          <h4 className="font-display font-bold text-foreground mb-3 text-sm">روابط سريعة</h4>
          <div className="flex flex-col gap-2 text-xs sm:text-sm text-muted-foreground">
            <button onClick={onScrollToOrder} className="hover:text-primary transition-colors text-right">اطلب الآن</button>
            <a href="#services" className="hover:text-primary transition-colors">الخدمات</a>
            <a href="#features" className="hover:text-primary transition-colors">المميزات</a>
          </div>
        </div>
        <div>
          <h4 className="font-display font-bold text-foreground mb-3 text-sm">حسابي</h4>
          <div className="flex flex-col gap-2 text-xs sm:text-sm text-muted-foreground">
            <Link to="/login" className="hover:text-primary transition-colors">تسجيل الدخول</Link>
            <Link to="/login?tab=register" className="hover:text-primary transition-colors">إنشاء حساب</Link>
          </div>
        </div>
        <div>
          <h4 className="font-display font-bold text-foreground mb-3 text-sm">تواصل معنا</h4>
          <div className="flex flex-col gap-2 text-xs sm:text-sm text-muted-foreground">
            <a href="https://t.me/XPROBOOSTBOT" target="_blank" rel="noopener" className="hover:text-primary transition-colors">📱 تلجرام</a>
            <span>📧 support@xproboost.com</span>
          </div>
        </div>
      </div>
      <div className="border-t border-border/20 pt-4 flex flex-col sm:flex-row items-center justify-between gap-2">
        <p className="text-muted-foreground text-[10px] sm:text-xs">© 2025 XproBOOST. جميع الحقوق محفوظة.</p>
        <p className="text-muted-foreground text-[10px] sm:text-xs flex items-center gap-1">
          صنع بـ <Heart className="h-3 w-3 text-primary fill-primary" /> للاعبين العرب
        </p>
      </div>
    </div>
  </footer>
);

export default FooterSection;
