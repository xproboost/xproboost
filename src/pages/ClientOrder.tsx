import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import { motion } from "framer-motion";
import { ArrowRight, Gamepad2, Package, ShoppingCart, Loader2, CheckCircle } from "lucide-react";
import { getGameImage } from "@/lib/gameImages";
import xproLogo from "@/assets/xpro-logo.png";
import { cn } from "@/lib/utils";

const ClientOrder = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [games, setGames] = useState<any[]>([]);
  const [packages, setPackages] = useState<any[]>([]);
  const [selectedGame, setSelectedGame] = useState<string | null>(null);
  const [selectedPkg, setSelectedPkg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [ordering, setOrdering] = useState(false);

  useEffect(() => {
    supabase.from("games").select("*").eq("is_active", true).then(({ data }) => {
      setGames(data || []);
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    if (!selectedGame) { setPackages([]); return; }
    supabase.from("packages").select("*").eq("game_id", selectedGame).eq("is_active", true).then(({ data }) => {
      setPackages(data || []);
      setSelectedPkg(null);
    });
  }, [selectedGame]);

  const handleOrder = async () => {
    if (!user || !selectedPkg) return;
    setOrdering(true);
    try {
      // Get bot_user linked to this auth user or create a virtual one
      // For now we need to link via a lookup. We'll check if there's a bot_user with matching profile
      const pkg = packages.find(p => p.id === selectedPkg);
      if (!pkg) throw new Error("الباقة غير موجودة");

      // Check if user has a bot_user record linked
      const { data: profile } = await supabase.from("profiles").select("id").eq("user_id", user.id).single();
      
      // We'll use the profile id as a reference - but orders need bot_user_id
      // For web orders, we create a bot_user record for the web user if not exists
      let botUserId: string;
      const { data: existingBotUser } = await supabase
        .from("bot_users")
        .select("id")
        .eq("username", `web_${user.id.slice(0, 8)}`)
        .single();

      if (existingBotUser) {
        botUserId = existingBotUser.id;
      } else {
        const { data: newBotUser, error: botError } = await supabase
          .from("bot_users")
          .insert({
            telegram_id: Math.floor(Math.random() * 9000000000) + 1000000000,
            username: `web_${user.id.slice(0, 8)}`,
            first_name: user.user_metadata?.display_name || user.email?.split("@")[0] || "Web User",
          })
          .select()
          .single();
        if (botError) throw botError;
        botUserId = newBotUser.id;
      }

      const { error } = await supabase.from("orders").insert({
        bot_user_id: botUserId,
        package_id: pkg.id,
        base_amount: pkg.price,
        final_price: pkg.price,
        commission_amount: pkg.price * 0.15,
        booster_profit: pkg.price * 0.85,
        status: "new",
      });
      if (error) throw error;

      toast({ title: "✅ تم إنشاء الطلب!", description: `${pkg.name} - $${pkg.price}` });
      navigate("/client");
    } catch (error: any) {
      toast({ title: "خطأ", description: error.message, variant: "destructive" });
    } finally {
      setOrdering(false);
    }
  };

  const selectedPkgData = packages.find(p => p.id === selectedPkg);

  return (
    <div className="min-h-screen bg-background circuit-pattern" dir="rtl">
      <nav className="sticky top-0 z-20 border-b border-border/30 bg-background/90 backdrop-blur-lg">
        <div className="max-w-4xl mx-auto flex items-center justify-between px-4 py-3">
          <Link to="/" className="flex items-center gap-2">
            <img src={xproLogo} alt="XproBOOST" className="h-9" />
          </Link>
          <Button variant="ghost" size="sm" asChild>
            <Link to="/client" className="text-muted-foreground">
              <ArrowRight className="h-4 w-4 ml-1" />
              لوحة التحكم
            </Link>
          </Button>
        </div>
      </nav>

      <div className="max-w-4xl mx-auto p-4 md:p-6 space-y-6">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className="font-display text-3xl font-bold">
            طلب <span className="text-primary text-glow">تعزيز جديد</span>
          </h1>
          <p className="text-muted-foreground mt-1">اختر اللعبة ثم الباقة المطلوبة</p>
        </motion.div>

        {/* Step 1: Choose Game */}
        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="font-display text-lg flex items-center gap-2">
              <Gamepad2 className="h-5 w-5 text-primary" />
              1. اختر اللعبة
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex justify-center py-6"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {games.map((game) => (
                  <button
                    key={game.id}
                    onClick={() => setSelectedGame(game.id)}
                    className={cn(
                      "rounded-xl border p-4 text-center transition-all duration-200 hover:border-primary/50",
                      selectedGame === game.id
                        ? "border-primary bg-primary/10 border-glow"
                        : "border-border/30 bg-secondary/30"
                    )}
                  >
                    {getGameImage(game.name) ? (
                      <img src={getGameImage(game.name)!} alt={game.name} className="h-12 w-12 mx-auto mb-2 rounded-lg object-contain" />
                    ) : (
                      <Gamepad2 className={cn("h-8 w-8 mx-auto mb-2", selectedGame === game.id ? "text-primary" : "text-muted-foreground")} />
                    )}
                    <p className="font-display font-bold text-sm">{game.name}</p>
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Step 2: Choose Package */}
        {selectedGame && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <Card className="glass-card">
              <CardHeader>
                <CardTitle className="font-display text-lg flex items-center gap-2">
                  <Package className="h-5 w-5 text-primary" />
                  2. اختر الباقة
                </CardTitle>
              </CardHeader>
              <CardContent>
                {packages.length === 0 ? (
                  <p className="text-muted-foreground text-center py-6">لا توجد باقات متاحة لهذه اللعبة</p>
                ) : (
                  <div className="space-y-2">
                    {packages.map((pkg) => (
                      <button
                        key={pkg.id}
                        onClick={() => setSelectedPkg(pkg.id)}
                        className={cn(
                          "w-full flex items-center justify-between rounded-lg border p-4 transition-all duration-200",
                          selectedPkg === pkg.id
                            ? "border-primary bg-primary/10 border-glow"
                            : "border-border/30 bg-secondary/30 hover:border-primary/30"
                        )}
                      >
                        <div className="flex items-center gap-3">
                          {selectedPkg === pkg.id && <CheckCircle className="h-5 w-5 text-primary" />}
                          <div className="text-right">
                            <p className="font-display font-bold">{pkg.name}</p>
                            {pkg.description && <p className="text-xs text-muted-foreground">{pkg.description}</p>}
                          </div>
                        </div>
                        <span className="font-display text-lg font-bold text-primary">${pkg.price}</span>
                      </button>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* Step 3: Confirm */}
        {selectedPkgData && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <Card className="glass-card border-glow">
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="font-display text-xl font-bold">تأكيد الطلب</h3>
                    <p className="text-muted-foreground text-sm">
                      {games.find(g => g.id === selectedGame)?.name} - {selectedPkgData.name}
                    </p>
                  </div>
                  <div className="text-left">
                    <p className="font-display text-3xl font-bold text-primary">${selectedPkgData.price}</p>
                  </div>
                </div>
                <Button
                  onClick={handleOrder}
                  disabled={ordering}
                  className="w-full glow-red-intense font-display text-lg py-6 gradient-gaming"
                >
                  {ordering ? <Loader2 className="animate-spin ml-2" /> : <ShoppingCart className="ml-2 h-5 w-5" />}
                  تأكيد الطلب
                </Button>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </div>
    </div>
  );
};

export default ClientOrder;
