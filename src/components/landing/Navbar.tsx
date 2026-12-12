import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Menu, X, Sun, Moon, Send, User, Gamepad2, Layers3, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTheme } from "next-themes";
import { useAuth } from "@/contexts/AuthContext";
import xproLogo from "@/assets/xpro-logo.png";

const BOT_USERNAME = "XPROBOOSTBOT";

interface NavbarProps {
  onScrollToOrder: () => void;
}

const Navbar = ({ onScrollToOrder }: NavbarProps) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { theme, setTheme } = useTheme();
  const { user, role } = useAuth();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileMenuOpen]);

  const closeMobileMenu = () => setMobileMenuOpen(false);
  const toggleTheme = () => setTheme(theme === "dark" ? "light" : "dark");
  const dashboardPath =
    role === "client" ? "/client" :
    role === "booster" ? "/booster" :
    role === "employee" ? "/employee" :
    role === "marketer" ? "/marketer" : "/dashboard";

  const goToOrder = () => {
    closeMobileMenu();
    onScrollToOrder();
  };

  return (
    <>
      <div className={`sticky top-0 z-40 border-b transition-all duration-300 ${
        scrolled
          ? "border-primary/10 bg-background/90 shadow-[0_8px_30px_-15px_hsl(var(--primary)/0.3)] backdrop-blur-xl"
          : "border-transparent bg-background/70 backdrop-blur-md"
      }`}>
        <nav aria-label="التنقل الرئيسي" className={`relative mx-auto flex max-w-7xl items-center justify-between px-4 transition-all duration-300 sm:px-6 ${
          scrolled ? "py-2" : "py-3 sm:py-4"
        }`}>
          <Link to="/" aria-label="XproBOOST — الصفحة الرئيسية" className="shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <img src={xproLogo} alt="XproBOOST" className="h-10 w-auto sm:h-12" />
          </Link>

          <div className="hidden items-center gap-1 md:flex">
            <Button asChild variant="ghost" size="sm" className="font-display text-muted-foreground hover:text-foreground"><Link to="/shop">المتجر</Link></Button>
            <Button variant="ghost" size="sm" onClick={goToOrder} className="font-display text-muted-foreground hover:text-foreground">
              اطلب الآن
            </Button>
            <Button variant="ghost" size="sm" asChild className="text-muted-foreground hover:text-foreground">
              <a href="#services">الخدمات</a>
            </Button>
            <Button variant="ghost" size="sm" asChild className="text-muted-foreground hover:text-foreground">
              <a href="#games-showcase">الألعاب</a>
            </Button>
            <Button variant="ghost" size="sm" asChild className="text-muted-foreground hover:text-foreground">
              <a href="#features">المميزات</a>
            </Button>
            <Button variant="ghost" size="sm" asChild className="gap-1 text-muted-foreground hover:text-foreground">
              <a href={`https://t.me/${BOT_USERNAME}`} target="_blank" rel="noopener noreferrer">
                <Send className="h-3.5 w-3.5" /> البوت
              </a>
            </Button>
            <div className="mx-1 h-5 w-px bg-border/60" />
            <Button variant="ghost" size="icon" className="h-9 w-9" onClick={toggleTheme} aria-label={theme === "dark" ? "التبديل إلى الوضع النهاري" : "التبديل إلى الوضع الليلي"}>
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
            {user ? (
              <Button asChild size="sm" className="glow-primary gap-1.5 font-display">
                <Link to={dashboardPath}><User className="h-3.5 w-3.5" /> لوحتي</Link>
              </Button>
            ) : (
              <>
                <Button asChild variant="outline" size="sm" className="border-primary/30 font-display hover:bg-primary/10">
                  <Link to="/login">تسجيل الدخول</Link>
                </Button>
                <Button asChild size="sm" className="glow-primary font-display">
                  <Link to="/login?tab=register">إنشاء حساب</Link>
                </Button>
              </>
            )}
          </div>

          <div className="flex items-center gap-1 md:hidden">
            <Button variant="ghost" size="icon" className="h-9 w-9" onClick={toggleTheme} aria-label={theme === "dark" ? "التبديل إلى الوضع النهاري" : "التبديل إلى الوضع الليلي"}>
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-10 w-10"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="فتح قائمة التنقل"
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-navigation"
            >
              <Menu className="h-6 w-6" />
            </Button>
          </div>
        </nav>
      </div>

      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            <motion.button
              type="button"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              aria-label="إغلاق القائمة"
              className="fixed inset-0 z-50 cursor-default bg-black/60 backdrop-blur-sm"
              onClick={closeMobileMenu}
            />
            <motion.aside
              id="mobile-navigation"
              role="dialog"
              aria-modal="true"
              aria-label="قائمة التنقل"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="fixed inset-y-0 right-0 z-[51] flex w-[min(21rem,88vw)] flex-col border-l border-border/50 bg-card p-5 shadow-2xl sm:p-6"
            >
              <div className="mb-8 flex items-center justify-between">
                <Link to="/" onClick={closeMobileMenu} aria-label="الصفحة الرئيسية">
                  <img src={xproLogo} alt="XproBOOST" className="h-10 w-auto" />
                </Link>
                <Button variant="ghost" size="icon" onClick={closeMobileMenu} aria-label="إغلاق قائمة التنقل">
                  <X className="h-5 w-5" />
                </Button>
              </div>

              <div className="flex flex-1 flex-col gap-2">
                <Button asChild variant="ghost" className="min-h-11 justify-start" onClick={closeMobileMenu}><Link to="/shop"><ShoppingBag className="ml-2 h-4 w-4" /> المتجر الجديد</Link></Button>
                <Button variant="ghost" className="min-h-11 justify-start" onClick={goToOrder}>🛒 اطلب الآن</Button>
                <Button asChild variant="ghost" className="min-h-11 justify-start" onClick={closeMobileMenu}>
                  <a href="#services"><Layers3 className="ml-2 h-4 w-4" /> الخدمات</a>
                </Button>
                <Button asChild variant="ghost" className="min-h-11 justify-start" onClick={closeMobileMenu}>
                  <a href="#games-showcase"><Gamepad2 className="ml-2 h-4 w-4" /> الألعاب</a>
                </Button>
                <Button asChild variant="ghost" className="min-h-11 justify-start" onClick={closeMobileMenu}>
                  <a href="#features">⭐ المميزات</a>
                </Button>
                <Button asChild variant="ghost" className="min-h-11 justify-start gap-2" onClick={closeMobileMenu}>
                  <a href={`https://t.me/${BOT_USERNAME}`} target="_blank" rel="noopener noreferrer">
                    <Send className="h-4 w-4" /> بوت Telegram
                  </a>
                </Button>
                <div className="my-3 border-t border-border/50" />
                {user ? (
                  <Button asChild className="glow-primary min-h-11 gap-1.5 font-display" onClick={closeMobileMenu}>
                    <Link to={dashboardPath}><User className="h-4 w-4" /> لوحتي</Link>
                  </Button>
                ) : (
                  <>
                    <Button asChild variant="outline" className="min-h-11 border-primary/30 font-display" onClick={closeMobileMenu}>
                      <Link to="/login">تسجيل الدخول</Link>
                    </Button>
                    <Button asChild className="glow-primary min-h-11 font-display" onClick={closeMobileMenu}>
                      <Link to="/login?tab=register">إنشاء حساب</Link>
                    </Button>
                  </>
                )}
              </div>
              <p className="pt-5 text-center text-xs text-muted-foreground">XproBOOST · منصة خدمات الألعاب</p>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
};

export default Navbar;
