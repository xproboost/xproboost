import {
  LayoutDashboard, ShoppingCart, Wallet, MessageCircle, MoreHorizontal,
  Trophy, Users, CreditCard, Gamepad2, BarChart2, Package, Zap,
  Calculator, Crown, Store, Gavel, AlertTriangle, Send, Brain,
  Megaphone, ShieldCheck, Shield, ClipboardList, Star, Tag, Ticket, BriefcaseBusiness,
  Link as LinkIcon, DollarSign, UserCheck, Home,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

export type NavItem = { label: string; icon: LucideIcon; path: string };
export type RoleKey = "admin" | "client" | "booster" | "employee" | "marketer";

/** Primary 4 items shown in bottom tab bar (5th slot is always "المزيد") */
export const primaryNav: Record<RoleKey, NavItem[]> = {
  client: [
    { label: "الرئيسية", icon: Home, path: "/client" },
    { label: "طلب جديد", icon: ShoppingCart, path: "/client/order" },
    { label: "الدردشة", icon: MessageCircle, path: "/client/chat" },
    { label: "المتجر", icon: Store, path: "/" },
  ],
  booster: [
    { label: "لوحتي", icon: LayoutDashboard, path: "/booster" },
    { label: "طلباتي", icon: ShoppingCart, path: "/booster/orders" },
    { label: "الإنجازات", icon: Trophy, path: "/booster/achievements" },
    { label: "الدردشة", icon: MessageCircle, path: "/booster/chat" },
  ],
  admin: [
    { label: "الرئيسية", icon: LayoutDashboard, path: "/dashboard" },
    { label: "الطلبات", icon: ShoppingCart, path: "/dashboard/orders" },
    { label: "المستخدمون", icon: Users, path: "/dashboard/users" },
    { label: "المدفوعات", icon: CreditCard, path: "/dashboard/payment-methods" },
  ],
  employee: [
    { label: "الرئيسية", icon: LayoutDashboard, path: "/employee" },
    { label: "الطلبات", icon: ShoppingCart, path: "/employee/orders" },
    { label: "المعززون", icon: UserCheck, path: "/employee/boosters" },
    { label: "الدردشة", icon: MessageCircle, path: "/employee/chat" },
  ],
  marketer: [
    { label: "الرئيسية", icon: LayoutDashboard, path: "/marketer" },
    { label: "الأرباح", icon: DollarSign, path: "/marketer/earnings" },
    { label: "الإحالات", icon: Users, path: "/marketer/referrals" },
    { label: "روابطي", icon: LinkIcon, path: "/marketer/links" },
  ],
};

/** All other items — surfaced through the "More" drawer */
export const secondaryNav: Record<RoleKey, NavItem[]> = {
  client: [
    { label: "الانضمام للفريق", icon: BriefcaseBusiness, path: "/apply-role" },
  ],
  booster: [
    { label: "المحفظة", icon: Wallet, path: "/booster/wallet" },
    { label: "ألعابي", icon: Gamepad2, path: "/booster/games" },
    { label: "الانضمام لدور آخر", icon: BriefcaseBusiness, path: "/apply-role" },
  ],
  admin: [
    { label: "الخدمات والأسعار", icon: Zap, path: "/dashboard/services" },
    { label: "حاسبة الأسعار", icon: Calculator, path: "/dashboard/calculator" },
    { label: "لوحة الأرباح", icon: BarChart2, path: "/dashboard/profits" },
    { label: "المعدّلات", icon: Gamepad2, path: "/dashboard/modifiers" },
    { label: "خصومات الكمية", icon: Tag, path: "/dashboard/discounts" },
    { label: "كوبونات الخصم", icon: Ticket, path: "/dashboard/coupons" },
    { label: "الألعاب والباقات", icon: Package, path: "/dashboard/packages" },
    { label: "إدارة الألعاب والصور", icon: Gamepad2, path: "/dashboard/games" },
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
  ],
  employee: [
    { label: "العملاء", icon: Users, path: "/employee/clients" },
    { label: "سجل النشاط", icon: ClipboardList, path: "/employee/activity" },
    { label: "الانضمام لدور آخر", icon: BriefcaseBusiness, path: "/apply-role" },
  ],
  marketer: [
    { label: "الانضمام لدور آخر", icon: BriefcaseBusiness, path: "/apply-role" },
  ],
};

export const moreItem: NavItem = {
  label: "المزيد",
  icon: MoreHorizontal,
  path: "__more__",
};
