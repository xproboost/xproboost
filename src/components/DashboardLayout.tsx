import { ReactNode, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard,
  ShoppingCart,
  Gamepad2,
  Crown,
  Users,
  Send,
  LogOut,
  Package,
  Zap,
  Calculator,
  BarChart2,
  Trophy,
  Wallet,
  Store,
  Gavel,
  AlertTriangle,
  Menu,
  X,
  Brain,
  MessageCircle,
  Shield,
  Megaphone,
  ShieldCheck,
  ClipboardList,
  Star,
  Tag,
  Ticket,
  CreditCard,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import CurrencyToggle from "@/components/CurrencyToggle";
import xproLogo from "@/assets/xpro-logo.png";

const navItems = [
  { label: "الرئيسية", icon: LayoutDashboard, path: "/dashboard" },
  { label: "الطلبات", icon: ShoppingCart, path: "/dashboard/orders" },
  { label: "الخدمات والأسعار", icon: Zap, path: "/dashboard/services" },
  { label: "حاسبة الأسعار", icon: Calculator, path: "/dashboard/calculator" },
  { label: "لوحة الأرباح", icon: BarChart2, path: "/dashboard/profits" },
  { label: "المعدّلات", icon: Gamepad2, path: "/dashboard/modifiers" },
  { label: "خصومات الكمية", icon: Tag, path: "/dashboard/discounts" },
  { label: "كوبونات الخصم", icon: Ticket, path: "/dashboard/coupons" },
  { label: "الألعاب والباقات", icon: Package, path: "/dashboard/packages" },
  { label: "إدارة الألعاب والصور", icon: Gamepad2, path: "/dashboard/games" },
  { label: "المستخدمين", icon: Users, path: "/dashboard/users" },
  { label: "نظام التحفيز", icon: Trophy, path: "/dashboard/gamification" },
  { label: "ترتيب المعززين", icon: Crown, path: "/dashboard/leaderboard" },
  { label: "المحفظة", icon: Wallet, path: "/dashboard/wallet" },
  { label: "سوق الحسابات", icon: Store, path: "/dashboard/marketplace" },
  { label: "المزادات", icon: Gavel, path: "/dashboard/auctions" },
  { label: "النزاعات", icon: AlertTriangle, path: "/dashboard/disputes" },
  { label: "رسائل جماعية", icon: Send, path: "/dashboard/broadcast" },
  { label: "محرك الذكاء", icon: Brain, path: "/dashboard/ai-engine" },
  { label: "المحادثات", icon: MessageCircle, path: "/dashboard/chat" },
  { label: "إدارة المسوّقين", icon: Megaphone, path: "/dashboard/marketers" },
  { label: "التحقق (KYC)", icon: ShieldCheck, path: "/dashboard/kyc" },
  { label: "إدارة الأدوار", icon: Shield, path: "/dashboard/roles" },
  { label: "سجل النشاطات", icon: ClipboardList, path: "/dashboard/activity-logs" },
  { label: "التقييمات", icon: Star, path: "/dashboard/ratings" },
  { label: "طرق الدفع", icon: CreditCard, path: "/dashboard/payment-methods" },
];

const DashboardLayout = ({ children }: { children: ReactNode }) => {
  const { signOut } = useAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const SidebarContent = () => (
    <>
      <div className="flex h-16 items-center gap-3 border-b border-border/50 px-4">
        <img src={xproLogo} alt="XproBOOST" className="h-10 w-auto" />
        <CurrencyToggle className="mr-auto" />
      </div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto p-3">
        {navItems.map((item, i) => {
          const isActive = location.pathname === item.path;
          return (
            <motion.div
              key={item.path}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.03 }}
            >
              <Link
                to={item.path}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all duration-200",
                  isActive
                    ? "bg-primary/15 text-primary border-glow"
                    : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-foreground"
                )}
              >
                <item.icon className={cn("h-4.5 w-4.5 flex-shrink-0", isActive && "drop-shadow-[0_0_6px_hsl(0_85%_50%/0.6)]")} />
                <span>{item.label}</span>
                {isActive && (
                  <motion.div
                    layoutId="activeIndicator"
                    className="mr-auto h-1.5 w-1.5 rounded-full bg-primary"
                    style={{ boxShadow: "0 0 8px hsl(0 85% 50% / 0.8)" }}
                  />
                )}
              </Link>
            </motion.div>
          );
        })}
      </nav>
      <div className="border-t border-border/50 p-3">
        <Button
          variant="ghost"
          className="w-full justify-start gap-3 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
          onClick={signOut}
        >
          <LogOut className="h-4 w-4" />
          تسجيل الخروج
        </Button>
      </div>
    </>
  );

  return (
    <div className="flex min-h-screen" dir="rtl">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 right-0 z-50 hidden w-60 flex-col border-l border-border/30 bg-sidebar lg:flex">
        <SidebarContent />
      </aside>

      {/* Mobile header */}
      <div className="fixed top-0 right-0 left-0 z-40 flex h-14 items-center border-b border-border/30 bg-background/90 backdrop-blur-lg px-4 lg:hidden">
        <Button variant="ghost" size="icon" onClick={() => setMobileOpen(true)}>
          <Menu className="h-5 w-5" />
        </Button>
        <img src={xproLogo} alt="XproBOOST" className="h-8 mr-3" />
      </div>

      {/* Mobile sidebar overlay */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm lg:hidden"
              onClick={() => setMobileOpen(false)}
            />
            <motion.aside
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="fixed inset-y-0 right-0 z-50 w-64 flex-col border-l border-border/30 bg-sidebar flex lg:hidden"
            >
              <Button
                variant="ghost"
                size="icon"
                className="absolute top-3 left-3"
                onClick={() => setMobileOpen(false)}
              >
                <X className="h-5 w-5" />
              </Button>
              <SidebarContent />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main content */}
      <main className="flex-1 lg:mr-60 pt-14 lg:pt-0">
        <motion.div
          key={location.pathname}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="p-4 lg:p-6 circuit-pattern min-h-screen"
        >
          {children}
        </motion.div>
      </main>
    </div>
  );
};

export default DashboardLayout;