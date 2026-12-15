import { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { canSeeAdminNavPath } from "@/lib/adminPermissions";
import { motion } from "framer-motion";
import MobileTabBar from "@/components/mobile/MobileTabBar";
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
  Bot,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import CurrencyToggle from "@/components/CurrencyToggle";
import xproLogo from "@/assets/xpro-logo.png";

type NavItem = { label: string; icon: any; path: string };
type NavGroup = { title: string; items: NavItem[] };

const navGroups: NavGroup[] = [
  {
    title: "نظرة عامة",
    items: [
      { label: "الرئيسية", icon: LayoutDashboard, path: "/dashboard" },
      { label: "لوحة الأرباح", icon: BarChart2, path: "/dashboard/profits" },
      { label: "سجل النشاطات", icon: ClipboardList, path: "/dashboard/activity-logs" },
    ],
  },
  {
    title: "الطلبات والمحادثات",
    items: [
      { label: "الطلبات", icon: ShoppingCart, path: "/dashboard/orders" },
      { label: "المحادثات", icon: MessageCircle, path: "/dashboard/chat" },
      { label: "النزاعات", icon: AlertTriangle, path: "/dashboard/disputes" },
      { label: "التقييمات", icon: Star, path: "/dashboard/ratings" },
    ],
  },
  {
    title: "الكتالوج والأسعار",
    items: [
      { label: "الخدمات والأسعار", icon: Zap, path: "/dashboard/services" },
      { label: "الألعاب والباقات", icon: Package, path: "/dashboard/packages" },
      { label: "إدارة الألعاب والصور", icon: Gamepad2, path: "/dashboard/games" },
      { label: "المعدّلات", icon: Gamepad2, path: "/dashboard/modifiers" },
      { label: "حاسبة الأسعار", icon: Calculator, path: "/dashboard/calculator" },
      { label: "خصومات الكمية", icon: Tag, path: "/dashboard/discounts" },
      { label: "كوبونات الخصم", icon: Ticket, path: "/dashboard/coupons" },
    ],
  },
  {
    title: "السوق والمحفظة",
    items: [
      { label: "المحفظة", icon: Wallet, path: "/dashboard/wallet" },
      { label: "طرق الدفع", icon: CreditCard, path: "/dashboard/payment-methods" },
      { label: "سوق الحسابات", icon: Store, path: "/dashboard/marketplace" },
      { label: "المزادات", icon: Gavel, path: "/dashboard/auctions" },
    ],
  },
  {
    title: "المستخدمون والأدوار",
    items: [
      { label: "المستخدمين", icon: Users, path: "/dashboard/users" },
      { label: "إدارة الأدوار", icon: Shield, path: "/dashboard/roles" },
      { label: "صلاحيات الإدارة", icon: ShieldCheck, path: "/dashboard/admin-access" },
      { label: "اتصال Telegram الإداري", icon: Send, path: "/dashboard/telegram-admin" },
      { label: "التحقق (KYC)", icon: ShieldCheck, path: "/dashboard/kyc" },
      { label: "إدارة المسوّقين", icon: Megaphone, path: "/dashboard/marketers" },
    ],
  },
  {
    title: "التحفيز والتسويق",
    items: [
      { label: "نظام التحفيز", icon: Trophy, path: "/dashboard/gamification" },
      { label: "ترتيب المعززين", icon: Crown, path: "/dashboard/leaderboard" },
      { label: "رسائل جماعية", icon: Send, path: "/dashboard/broadcast" },
      { label: "محرك الذكاء", icon: Brain, path: "/dashboard/ai-engine" },
      { label: "مركز تحكم البوتات", icon: Bot, path: "/dashboard/bot-control" },
    ],
  },
];

const DashboardLayout = ({ children }: { children: ReactNode }) => {
  const { signOut, roles, adminAccess, adminAccessStatus } = useAuth();
  const visibleNavGroups = navGroups
    .map((group) => ({ ...group, items: group.items.filter((item) =>
      canSeeAdminNavPath(item.path, adminAccess, adminAccessStatus, roles.includes("admin"))
    ) }))
    .filter((group) => group.items.length > 0);
  const location = useLocation();

  const SidebarContent = () => (
    <>
      <div className="flex h-16 items-center gap-3 border-b border-border/50 px-4">
        <img src={xproLogo} alt="XproBOOST" className="h-10 w-auto" />
        <CurrencyToggle className="mr-auto" />
      </div>
      <nav className="flex-1 overflow-y-auto p-3 space-y-4">
        {visibleNavGroups.map((group) => (
          <div key={group.title}>
            <div className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground/60">
              {group.title}
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const isActive = location.pathname === item.path;
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    className={cn(
                      "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all duration-200",
                      isActive
                        ? "bg-primary/15 text-primary border-glow"
                        : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-foreground"
                    )}
                  >
                    <item.icon className={cn("h-4 w-4 flex-shrink-0", isActive && "drop-shadow-[0_0_6px_hsl(0_85%_50%/0.6)]")} />
                    <span className="truncate">{item.label}</span>
                    {isActive && (
                      <motion.div
                        layoutId="activeIndicator"
                        className="mr-auto h-1.5 w-1.5 rounded-full bg-primary"
                        style={{ boxShadow: "0 0 8px hsl(0 85% 50% / 0.8)" }}
                      />
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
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

      {/* Mobile header (brand only — nav lives in bottom tab bar) */}
      <div className="fixed top-0 right-0 left-0 z-40 flex h-14 items-center justify-between border-b border-border/30 bg-background/90 backdrop-blur-lg px-4 lg:hidden">
        <img src={xproLogo} alt="XproBOOST" className="h-8" />
        <CurrencyToggle />
      </div>

      {/* Main content */}
      <main className="min-w-0 w-full flex-1 lg:mr-60 pt-14 lg:pt-0 pb-24 lg:pb-0">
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

      <MobileTabBar role="admin" />
    </div>
  );
};

export default DashboardLayout;