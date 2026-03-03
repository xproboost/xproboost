import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import Index from "./pages/Index";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Orders from "./pages/Orders";
import Packages from "./pages/Packages";
import BotUsers from "./pages/BotUsers";
import Broadcast from "./pages/Broadcast";
import Services from "./pages/Services";
import PriceCalculator from "./pages/PriceCalculator";
import ProfitDashboard from "./pages/ProfitDashboard";
import Modifiers from "./pages/Modifiers";
import Gamification from "./pages/Gamification";
import WalletPage from "./pages/WalletPage";
import Marketplace from "./pages/Marketplace";
import Auctions from "./pages/Auctions";
import Disputes from "./pages/Disputes";
import AIEngine from "./pages/AIEngine";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, loading } = useAuth();
  if (loading) return (
    <div className="flex min-h-screen items-center justify-center bg-background circuit-pattern">
      <div className="h-10 w-10 animate-spin rounded-full border-2 border-primary border-t-transparent glow-primary" />
    </div>
  );
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/login" element={<Login />} />
            <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
            <Route path="/dashboard/orders" element={<ProtectedRoute><Orders /></ProtectedRoute>} />
            <Route path="/dashboard/packages" element={<ProtectedRoute><Packages /></ProtectedRoute>} />
            <Route path="/dashboard/users" element={<ProtectedRoute><BotUsers /></ProtectedRoute>} />
            <Route path="/dashboard/broadcast" element={<ProtectedRoute><Broadcast /></ProtectedRoute>} />
            <Route path="/dashboard/services" element={<ProtectedRoute><Services /></ProtectedRoute>} />
            <Route path="/dashboard/calculator" element={<ProtectedRoute><PriceCalculator /></ProtectedRoute>} />
            <Route path="/dashboard/profits" element={<ProtectedRoute><ProfitDashboard /></ProtectedRoute>} />
            <Route path="/dashboard/modifiers" element={<ProtectedRoute><Modifiers /></ProtectedRoute>} />
            <Route path="/dashboard/gamification" element={<ProtectedRoute><Gamification /></ProtectedRoute>} />
            <Route path="/dashboard/wallet" element={<ProtectedRoute><WalletPage /></ProtectedRoute>} />
            <Route path="/dashboard/marketplace" element={<ProtectedRoute><Marketplace /></ProtectedRoute>} />
            <Route path="/dashboard/auctions" element={<ProtectedRoute><Auctions /></ProtectedRoute>} />
            <Route path="/dashboard/disputes" element={<ProtectedRoute><Disputes /></ProtectedRoute>} />
            <Route path="/dashboard/ai-engine" element={<ProtectedRoute><AIEngine /></ProtectedRoute>} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;