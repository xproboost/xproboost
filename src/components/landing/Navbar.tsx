import { useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import xproLogo from "@/assets/xpro-logo.png";

interface NavbarProps {
  onScrollToOrder: () => void;
}

const Navbar = ({ onScrollToOrder }: NavbarProps) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <>
      <nav className="relative z-20 flex items-center justify-between px-6 py-4 max-w-7xl mx-auto">
        <img src={xproLogo} alt="XproBOOST" className="h-12 w-auto" />
        <div className="hidden md:flex gap-2 items-center">
          <Button
            variant="ghost"
            size="sm"
            onClick={onScrollToOrder}
            className="text-muted-foreground hover:text-foreground font-display"
          >
            اطلب الآن
          </Button>
          <Button
            variant="ghost"
            size="sm"
            asChild
            className="text-muted-foreground hover:text-foreground"
          >
            <a href="#services">الخدمات</a>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            asChild
            className="text-muted-foreground hover:text-foreground"
          >
            <a href="#features">المميزات</a>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            asChild
            className="text-muted-foreground hover:text-foreground"
          >
            <a
              href="https://t.me/XPROBOOSTBOT"
              target="_blank"
              rel="noopener"
            >
              بوت تلجرام
            </a>
          </Button>
          <div className="h-5 w-px bg-border/50 mx-1" />
          <Button
            asChild
            variant="outline"
            size="sm"
            className="border-primary/30 hover:bg-primary/10 font-display"
          >
            <Link to="/login">تسجيل الدخول</Link>
          </Button>
          <Button asChild size="sm" className="glow-primary font-display">
            <Link to="/login?tab=register">إنشاء حساب</Link>
          </Button>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="md:hidden"
          onClick={() => setMobileMenuOpen(true)}
        >
          <Menu className="h-6 w-6" />
        </Button>
      </nav>

      {/* Mobile menu */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
              onClick={() => setMobileMenuOpen(false)}
            />
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="fixed inset-y-0 right-0 z-50 w-72 bg-card border-l border-border/30 flex flex-col p-6"
            >
              <div className="flex items-center justify-between mb-8">
                <img src={xproLogo} alt="XproBOOST" className="h-10" />
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <X className="h-5 w-5" />
                </Button>
              </div>
              <div className="flex flex-col gap-3">
                <Button
                  variant="ghost"
                  className="justify-start"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onScrollToOrder();
                  }}
                >
                  🛒 اطلب الآن
                </Button>
                <Button
                  asChild
                  variant="ghost"
                  className="justify-start"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <a href="#services">📦 الخدمات</a>
                </Button>
                <Button
                  asChild
                  variant="ghost"
                  className="justify-start"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <a href="#features">⭐ المميزات</a>
                </Button>
                <Button
                  asChild
                  variant="ghost"
                  className="justify-start"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <a
                    href="https://t.me/XPROBOOSTBOT"
                    target="_blank"
                    rel="noopener"
                  >
                    🤖 بوت تلجرام
                  </a>
                </Button>
                <div className="my-2 border-t border-border/30" />
                <Button
                  asChild
                  variant="outline"
                  className="border-primary/30 font-display"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <Link to="/login">تسجيل الدخول</Link>
                </Button>
                <Button
                  asChild
                  className="glow-primary font-display"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <Link to="/login?tab=register">إنشاء حساب</Link>
                </Button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
};

export default Navbar;
