import { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import {
  LayoutDashboard,
  ShoppingCart,
  Gamepad2,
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
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const navItems = [
  { label: "الرئيسية", icon: LayoutDashboard, path: "/dashboard" },
  { label: "الطلبات", icon: ShoppingCart, path: "/dashboard/orders" },
  { label: "الخدمات والأسعار", icon: Zap, path: "/dashboard/services" },
  { label: "حاسبة الأسعار", icon: Calculator, path: "/dashboard/calculator" },
  { label: "لوحة الأرباح", icon: BarChart2, path: "/dashboard/profits" },
  { label: "المعدّلات", icon: Gamepad2, path: "/dashboard/modifiers" },
  { label: "الألعاب والباقات", icon: Package, path: "/dashboard/packages" },
  { label: "المستخدمين", icon: Users, path: "/dashboard/users" },
  { label: "Gamification", icon: Trophy, path: "/dashboard/gamification" },
  { label: "المحفظة", icon: Wallet, path: "/dashboard/wallet" },
  { label: "سوق الحسابات", icon: Store, path: "/dashboard/marketplace" },
  { label: "المزادات", icon: Gavel, path: "/dashboard/auctions" },
  { label: "النزاعات", icon: AlertTriangle, path: "/dashboard/disputes" },
  { label: "رسائل جماعية", icon: Send, path: "/dashboard/broadcast" },
  { label: "محرك الذكاء", icon: Zap, path: "/dashboard/ai-engine" },
];

const DashboardLayout = ({ children }: { children: ReactNode }) => {
  const { signOut } = useAuth();
  const location = useLocation();

  return (
    <div className="flex min-h-screen" dir="rtl">
      {/* Sidebar */}
      <aside className="fixed inset-y-0 right-0 z-50 flex w-64 flex-col border-l border-border bg-sidebar">
        <div className="flex h-16 items-center gap-2 border-b border-border px-6">
          <Gamepad2 className="h-7 w-7 text-primary" />
          <span className="font-display text-xl font-bold tracking-wide">
            Xpro <span className="text-primary">BOOST</span>
          </span>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto p-4">
          {navItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all",
                location.pathname === item.path
                  ? "bg-primary/15 text-primary glow-primary"
                  : "text-sidebar-foreground hover:bg-sidebar-accent"
              )}
            >
              <item.icon className="h-5 w-5" />
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="border-t border-border p-4">
          <Button
            variant="ghost"
            className="w-full justify-start gap-3 text-muted-foreground hover:text-destructive"
            onClick={signOut}
          >
            <LogOut className="h-5 w-5" />
            تسجيل الخروج
          </Button>
        </div>
      </aside>

      {/* Main content */}
      <main className="mr-64 flex-1 p-6">
        {children}
      </main>
    </div>
  );
};

export default DashboardLayout;
