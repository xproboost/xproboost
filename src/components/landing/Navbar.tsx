import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Menu, X, Sun, Moon, Send, User } from "lucide-react";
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

  const toggleTheme = () => setTheme(theme === "dark" ? "light" : "dark");

  const dashboardPath = role === "client" ? "/client" : role === "booster" ? "/booster" : role === "employee" ? "/employee" : role === "marketer" ? "/marketer" : "/dashboard";

  return (
    <>
      <div className={`sticky top-0 z-40 transition-all duration-300 ${scrolled ? "bg-background/80 backdrop-blur-xl border-b border-primary/10 shadow-[0_8px_30px_-15px_hsl(var(--primary)/0.3)]" : "bg-transparent"}`}>
      <nav className={`relative z-20 flex items-center justify-between px-6 max-w-7xl mx-auto transition-all duration-300 ${scrolled ? "py-2" : "py-4"}`}>
        <img src={xproLogo} alt="شعار منصة XproBOOST لتعزيز وشحن الألعاب" className="h-12 w-auto" />
        <div className="hidden md:flex gap-2 items-center">
          <Button variant="ghost" size="sm" onClick={onScrollToOrder} className="text-muted-foreground hover:text-foreground font-display">
            اطلب الآن
          </Button>
          <Button variant="ghost" size="sm" asChild className="text-muted-foreground hover:text-foreground">
            <a href="#services">الخدمات</a>
          </Button>
          <Button variant="ghost" size="sm" asChild className="text-muted-foreground hover:text-foreground">
            <a href="#features">المميزات</a>
          </Button>
          <Button variant="ghost" size="sm" asChild className="text-muted-foreground hover:text-foreground gap-1">
            <a href={`https://t.me/${BOT_USERNAME}`} target="_blank" rel="noopener">
              <Send className="h-3.5 w-3.5" /> البوت
            </a>
          </Button>
          <div className="h-5 w-px bg-border/50 mx-1" />
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={toggleTheme} aria-label={theme === "dark" ? "التبديل إلى الوضع النهاري" : "التبديل إلى الوضع الليلي"}>
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
          {user ? (
            <Button asChild size="sm" className="glow-primary font-display gap-1.5">
              <Link to={dashboardPath}>
                <User className="h-3.5 w-3.5" /> لوحتي
              </Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="outline" size="sm" className="border-primary/30 hover:bg-primary/10 font-display">
                <Link to="/login">تسجيل الدخول</Link>
              </Button>
              <Button asChild size="sm" className="glow-primary font-display">
                <Link to="/login?tab=register">إنشاء حساب</Link>
              </Button>
            </>
          )}
        </div>
        <div className="flex items-center gap-1 md:hidden">
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={toggleTheme} aria-label={theme === "dark" ? "التبديل إلى الوضع النهاري" : "التبديل إلى الوضع الليلي"}>
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
          <Button variant="ghost" size="icon" onClick={() => setMobileMenuOpen(true)} aria-label="فتح قائمة التنقل">
            <Menu className="h-6 w-6" />
          </Button>
        </div>
      </nav>
      </div>

      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
              onClick={() => setMobileMenuOpen(false)}
            />
            <motion.div
              initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="fixed inset-y-0 right-0 z-50 w-72 bg-card border-l border-border/30 flex flex-col p-6"
            >
              <div className="flex items-center justify-between mb-8">
                <img src={xproLogo} alt="شعار منصة XproBOOST لتعزيز وشحن الألعاب" className="h-10" />
                <Button variant="ghost" size="icon" onClick={() => setMobileMenuOpen(false)} aria-label="إغلاق قائمة التنقل">
                  <X className="h-5 w-5" />
                </Button>
              </div>
              <div className="flex flex-col gap-3">
                <Button variant="ghost" className="justify-start" onClick={() => { setMobileMenuOpen(false); onScrollToOrder(); }}>
                  🛒 اطلب الآن
                </Button>
                <Button asChild variant="ghost" className="justify-start" onClick={() => setMobileMenuOpen(false)}>
                  <a href="#services">📦 الخدمات</a>
                </Button>
                <Button asChild variant="ghost" className="justify-start" onClick={() => setMobileMenuOpen(false)}>
                  <a href="#features">⭐ المميزات</a>
                </Button>
                <Button asChild variant="ghost" className="justify-start gap-2" onClick={() => setMobileMenuOpen(false)}>
                  <a href={`https://t.me/${BOT_USERNAME}`} target="_blank" rel="noopener">
                    <Send className="h-4 w-4" /> بوت تلجرام
                  </a>
                </Button>
                <div className="my-2 border-t border-border/30" />
                {user ? (
                  <Button asChild className="glow-primary font-display gap-1.5" onClick={() => setMobileMenuOpen(false)}>
                    <Link to={dashboardPath}>
                      <User className="h-4 w-4" /> لوحتي
                    </Link>
                  </Button>
                ) : (
                  <>
                    <Button asChild variant="outline" className="border-primary/30 font-display" onClick={() => setMobileMenuOpen(false)}>
                      <Link to="/login">تسجيل الدخول</Link>
                    </Button>
                    <Button asChild className="glow-primary font-display" onClick={() => setMobileMenuOpen(false)}>
                      <Link to="/login?tab=register">إنشاء حساب</Link>
                    </Button>
                  </>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
};

export default Navbar;
