import { Link } from "react-router-dom";
import xproLogo from "@/assets/xpro-logo.png";

interface FooterSectionProps {
  onScrollToOrder: () => void;
}

const FooterSection = ({ onScrollToOrder }: FooterSectionProps) => (
  <footer className="relative z-10 border-t border-border/30 py-8">
    <div className="max-w-6xl mx-auto px-6">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
        <div>
          <img
            src={xproLogo}
            alt="XproBOOST"
            className="h-10 w-auto mb-3 opacity-70"
          />
          <p className="text-muted-foreground text-sm">
            أفضل منصة لتعزيز وشحن الألعاب في الشرق الأوسط. سريع، آمن، وموثوق.
          </p>
        </div>
        <div>
          <h4 className="font-display font-bold text-foreground mb-3">
            روابط سريعة
          </h4>
          <div className="flex flex-col gap-2 text-sm text-muted-foreground">
            <button
              onClick={onScrollToOrder}
              className="hover:text-primary transition-colors text-right"
            >
              اطلب الآن
            </button>
            <a
              href="#services"
              className="hover:text-primary transition-colors"
            >
              الخدمات
            </a>
            <a
              href="#features"
              className="hover:text-primary transition-colors"
            >
              المميزات
            </a>
          </div>
        </div>
        <div>
          <h4 className="font-display font-bold text-foreground mb-3">
            حسابي
          </h4>
          <div className="flex flex-col gap-2 text-sm text-muted-foreground">
            <Link to="/login" className="hover:text-primary transition-colors">
              تسجيل الدخول
            </Link>
            <Link
              to="/login?tab=register"
              className="hover:text-primary transition-colors"
            >
              إنشاء حساب
            </Link>
          </div>
        </div>
        <div>
          <h4 className="font-display font-bold text-foreground mb-3">
            تواصل معنا
          </h4>
          <div className="flex flex-col gap-2 text-sm text-muted-foreground">
            <a
              href="https://t.me/XPROBOOSTBOT"
              target="_blank"
              rel="noopener"
              className="hover:text-primary transition-colors"
            >
              📱 تلجرام
            </a>
            <span>📧 support@xproboost.com</span>
          </div>
        </div>
      </div>
      <div className="border-t border-border/20 pt-4 text-center">
        <p className="text-muted-foreground text-xs">
          © 2025 XproBOOST. جميع الحقوق محفوظة.
        </p>
      </div>
    </div>
  </footer>
);

export default FooterSection;
