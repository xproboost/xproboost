import { ThemeProvider } from "next-themes";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { CurrencyProvider } from "@/hooks/useCurrency";
import Index from "./pages/Index";
import Shop from "./pages/Shop";
import GameDetail from "./pages/GameDetail";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Orders from "./pages/Orders";
import Packages from "./pages/Packages";
import AdminGames from "./pages/AdminGames";
import BotUsers from "./pages/BotUsers";
import Broadcast from "./pages/Broadcast";
import Services from "./pages/Services";
import PriceCalculator from "./pages/PriceCalculator";
import ProfitDashboard from "./pages/ProfitDashboard";
import Modifiers from "./pages/Modifiers";
import DiscountTiers from "./pages/DiscountTiers";
import CouponManagement from "./pages/CouponManagement";
import Gamification from "./pages/Gamification";
import WalletPage from "./pages/WalletPage";
import Marketplace from "./pages/Marketplace";
import Auctions from "./pages/Auctions";
import Disputes from "./pages/Disputes";
import AIEngine from "./pages/AIEngine";
import AdminChat from "./pages/AdminChat";
import RoleManagement from "./pages/RoleManagement";
import AdminAccessManagement from "./pages/AdminAccessManagement";
import BotControl from "./pages/BotControl";
import AdminMarketers from "./pages/AdminMarketers";
import AdminKYC from "./pages/AdminKYC";
import ActivityLogs from "./pages/ActivityLogs";
import Ratings from "./pages/Ratings";
import PaymentMethods from "./pages/PaymentMethods";
import ClientDashboard from "./pages/ClientDashboard";
import Leaderboard from "./pages/Leaderboard";
import ClientOrder from "./pages/ClientOrder";
import ClientChat from "./pages/ClientChat";
import BoosterDashboard from "./pages/booster/BoosterDashboard";
import BoosterOrders from "./pages/booster/BoosterOrders";
import BoosterWallet from "./pages/booster/BoosterWallet";
import BoosterAchievements from "./pages/booster/BoosterAchievements";
import BoosterChat from "./pages/booster/BoosterChat";
import BoosterGames from "./pages/booster/BoosterGames";
import EmployeeDashboard from "./pages/employee/EmployeeDashboard";
import EmployeeOrders from "./pages/employee/EmployeeOrders";
import EmployeeBoosters from "./pages/employee/EmployeeBoosters";
import EmployeeClients from "./pages/employee/EmployeeClients";
import EmployeeActivity from "./pages/employee/EmployeeActivity";
import EmployeeChat from "./pages/employee/EmployeeChat";
import MarketerDashboard from "./pages/marketer/MarketerDashboard";
import MarketerReferrals from "./pages/marketer/MarketerReferrals";
import MarketerEarnings from "./pages/marketer/MarketerEarnings";
import MarketerLinks from "./pages/marketer/MarketerLinks";
import NotFound from "./pages/NotFound";
import TelegramLink from "./pages/TelegramLink";
import TelegramAdminConnection from "./pages/TelegramAdminConnection";
import DiscordLink from "./pages/DiscordLink";
import OrderSuccess from "./pages/OrderSuccess";
import RoleMobileShell from "./components/mobile/RoleMobileShell";
import ImageReliability from "./components/ImageReliability";
import { roleHome, canAccessAnyRole } from "@/lib/roles";
import { canAccessAdminScope, isSuperAdminAccess, type AdminPermissionScope } from "@/lib/adminPermissions";

const queryClient = new QueryClient();

const ProtectedRoute = ({ children, allowedRoles, adminScope, superAdminOnly }: {
  children: React.ReactNode;
  allowedRoles?: string[];
  adminScope?: AdminPermissionScope;
  superAdminOnly?: boolean;
}) => {
  const { user, loading, role, roles, adminAccess, adminAccessStatus } = useAuth();
  const location = useLocation();
  if (loading) return (
    <div className="flex min-h-screen items-center justify-center bg-background circuit-pattern">
      <div className="h-10 w-10 animate-spin rounded-full border-2 border-primary border-t-transparent glow-primary" />
    </div>
  );
  if (!user) {
    const next = `${location.pathname}${location.search}${location.hash}`;
    return <Navigate to={`/login?next=${encodeURIComponent(next)}`} replace />;
  }
  if (superAdminOnly && !isSuperAdminAccess(adminAccess, adminAccessStatus)) {
    return <Navigate to={roleHome(role)} replace />;
  }
  if (adminScope && !canAccessAdminScope(adminAccess, adminAccessStatus, roles.includes("admin"), adminScope)) {
    return <Navigate to={roleHome(role)} replace />;
  }
  if (allowedRoles) {
    if (!role) {
      const next = `${location.pathname}${location.search}${location.hash}`;
      return <Navigate to={`/login?next=${encodeURIComponent(next)}`} replace />;
    }
    if (!canAccessAnyRole(roles, allowedRoles)) return <Navigate to={roleHome(role)} replace />;
  }
  return <>{children}</>;
};

const App = () => (
  <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false}>
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <CurrencyProvider>
      <TooltipProvider>
        <ImageReliability />
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/shop" element={<Shop />} />
            <Route path="/game/:id" element={<GameDetail />} />
            <Route path="/login" element={<Login />} />
            <Route path="/account/link-telegram" element={<ProtectedRoute><TelegramLink /></ProtectedRoute>} />
            <Route path="/account/link-discord" element={<ProtectedRoute><DiscordLink /></ProtectedRoute>} />
            
            {/* Client Routes */}
            <Route path="/client" element={<ProtectedRoute allowedRoles={["client"]}><RoleMobileShell role="client"><ClientDashboard /></RoleMobileShell></ProtectedRoute>} />
            <Route path="/client/order" element={<ProtectedRoute allowedRoles={["client"]}><RoleMobileShell role="client"><ClientOrder /></RoleMobileShell></ProtectedRoute>} />
            <Route path="/client/chat" element={<ProtectedRoute allowedRoles={["client"]}><RoleMobileShell role="client"><ClientChat /></RoleMobileShell></ProtectedRoute>} />
            <Route path="/order/success" element={<OrderSuccess />} />

            {/* Booster Routes */}
            <Route path="/booster" element={<ProtectedRoute allowedRoles={["booster"]}><BoosterDashboard /></ProtectedRoute>} />
            <Route path="/booster/orders" element={<ProtectedRoute allowedRoles={["booster"]}><BoosterOrders /></ProtectedRoute>} />
            <Route path="/booster/wallet" element={<ProtectedRoute allowedRoles={["booster"]}><BoosterWallet /></ProtectedRoute>} />
            <Route path="/booster/achievements" element={<ProtectedRoute allowedRoles={["booster"]}><BoosterAchievements /></ProtectedRoute>} />
            <Route path="/booster/chat" element={<ProtectedRoute allowedRoles={["booster"]}><BoosterChat /></ProtectedRoute>} />
            <Route path="/booster/games" element={<ProtectedRoute allowedRoles={["booster"]}><BoosterGames /></ProtectedRoute>} />

            {/* Marketer Routes */}
            <Route path="/marketer" element={<ProtectedRoute allowedRoles={["marketer"]}><MarketerDashboard /></ProtectedRoute>} />
            <Route path="/marketer/referrals" element={<ProtectedRoute allowedRoles={["marketer"]}><MarketerReferrals /></ProtectedRoute>} />
            <Route path="/marketer/earnings" element={<ProtectedRoute allowedRoles={["marketer"]}><MarketerEarnings /></ProtectedRoute>} />
            <Route path="/marketer/links" element={<ProtectedRoute allowedRoles={["marketer"]}><MarketerLinks /></ProtectedRoute>} />

            {/* Employee Routes */}
            <Route path="/employee" element={<ProtectedRoute allowedRoles={["employee"]}><EmployeeDashboard /></ProtectedRoute>} />
            <Route path="/employee/orders" element={<ProtectedRoute allowedRoles={["employee"]}><EmployeeOrders /></ProtectedRoute>} />
            <Route path="/employee/boosters" element={<ProtectedRoute allowedRoles={["employee"]}><EmployeeBoosters /></ProtectedRoute>} />
            <Route path="/employee/clients" element={<ProtectedRoute allowedRoles={["employee"]}><EmployeeClients /></ProtectedRoute>} />
            <Route path="/employee/activity" element={<ProtectedRoute allowedRoles={["employee"]}><EmployeeActivity /></ProtectedRoute>} />
            <Route path="/employee/chat" element={<ProtectedRoute allowedRoles={["employee"]}><EmployeeChat /></ProtectedRoute>} />

            {/* Admin Routes */}
            <Route path="/dashboard" element={<ProtectedRoute adminScope="dashboard"><Dashboard /></ProtectedRoute>} />
            <Route path="/dashboard/orders" element={<ProtectedRoute adminScope="orders"><Orders /></ProtectedRoute>} />
            <Route path="/dashboard/packages" element={<ProtectedRoute adminScope="catalog"><Packages /></ProtectedRoute>} />
            <Route path="/dashboard/games" element={<ProtectedRoute adminScope="catalog"><AdminGames /></ProtectedRoute>} />
            <Route path="/dashboard/users" element={<ProtectedRoute adminScope="users"><BotUsers /></ProtectedRoute>} />
            <Route path="/dashboard/broadcast" element={<ProtectedRoute adminScope="broadcast"><Broadcast /></ProtectedRoute>} />
            <Route path="/dashboard/services" element={<ProtectedRoute adminScope="catalog"><Services /></ProtectedRoute>} />
            <Route path="/dashboard/calculator" element={<ProtectedRoute adminScope="analytics"><PriceCalculator /></ProtectedRoute>} />
            <Route path="/dashboard/profits" element={<ProtectedRoute adminScope="analytics"><ProfitDashboard /></ProtectedRoute>} />
            <Route path="/dashboard/modifiers" element={<ProtectedRoute adminScope="catalog"><Modifiers /></ProtectedRoute>} />
            <Route path="/dashboard/discounts" element={<ProtectedRoute adminScope="catalog"><DiscountTiers /></ProtectedRoute>} />
            <Route path="/dashboard/coupons" element={<ProtectedRoute adminScope="catalog"><CouponManagement /></ProtectedRoute>} />
            <Route path="/dashboard/gamification" element={<ProtectedRoute adminScope="catalog"><Gamification /></ProtectedRoute>} />
            <Route path="/dashboard/leaderboard" element={<ProtectedRoute adminScope="analytics"><Leaderboard /></ProtectedRoute>} />
            <Route path="/dashboard/wallet" element={<ProtectedRoute adminScope="withdrawals"><WalletPage /></ProtectedRoute>} />
            <Route path="/dashboard/marketplace" element={<ProtectedRoute adminScope="catalog"><Marketplace /></ProtectedRoute>} />
            <Route path="/dashboard/auctions" element={<ProtectedRoute adminScope="catalog"><Auctions /></ProtectedRoute>} />
            <Route path="/dashboard/disputes" element={<ProtectedRoute adminScope="support"><Disputes /></ProtectedRoute>} />
            <Route path="/dashboard/ai-engine" element={<ProtectedRoute adminScope="analytics"><AIEngine /></ProtectedRoute>} />
            <Route path="/dashboard/chat" element={<ProtectedRoute adminScope="support"><AdminChat /></ProtectedRoute>} />
            <Route path="/dashboard/roles" element={<ProtectedRoute superAdminOnly><RoleManagement /></ProtectedRoute>} />
            <Route path="/dashboard/admin-access" element={<ProtectedRoute superAdminOnly><AdminAccessManagement /></ProtectedRoute>} />
            <Route path="/dashboard/telegram-admin" element={<ProtectedRoute superAdminOnly><TelegramAdminConnection /></ProtectedRoute>} />
            <Route path="/dashboard/bot-control" element={<ProtectedRoute adminScope="bots"><BotControl /></ProtectedRoute>} />
            <Route path="/dashboard/marketers" element={<ProtectedRoute adminScope="users"><AdminMarketers /></ProtectedRoute>} />
            <Route path="/dashboard/kyc" element={<ProtectedRoute adminScope="users"><AdminKYC /></ProtectedRoute>} />
            <Route path="/dashboard/activity-logs" element={<ProtectedRoute adminScope="analytics"><ActivityLogs /></ProtectedRoute>} />
            <Route path="/dashboard/ratings" element={<ProtectedRoute adminScope="analytics"><Ratings /></ProtectedRoute>} />
            <Route path="/dashboard/payment-methods" element={<ProtectedRoute adminScope="catalog"><PaymentMethods /></ProtectedRoute>} />
            
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
      </CurrencyProvider>
    </AuthProvider>
  </QueryClientProvider>
  </ThemeProvider>
);

export default App;
