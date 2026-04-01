import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import BoosterLayout from "@/components/BoosterLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { motion } from "framer-motion";
import { Gamepad2, Check, Plus, Loader2 } from "lucide-react";
import { toast } from "@/hooks/use-toast";

interface Game {
  id: string;
  name: string;
  image_url: string | null;
}

const BoosterGames = () => {
  const { user } = useAuth();
  const [games, setGames] = useState<Game[]>([]);
  const [myGameIds, setMyGameIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState<string | null>(null);
  const [botUserId, setBotUserId] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;

    const load = async () => {
      // Get bot_user linked to this auth user
      const { data: botUser } = await supabase
        .from("bot_users")
        .select("id")
        .eq("linked_auth_user_id", user.id)
        .single();

      if (!botUser) {
        setLoading(false);
        return;
      }

      setBotUserId(botUser.id);

      // Load all active games and booster's games in parallel
      const [gamesRes, myGamesRes] = await Promise.all([
        supabase.from("games").select("id, name, image_url").eq("is_active", true).order("name"),
        supabase.from("booster_games").select("game_id").eq("bot_user_id", botUser.id),
      ]);

      setGames(gamesRes.data || []);
      setMyGameIds(new Set((myGamesRes.data || []).map((g) => g.game_id)));
      setLoading(false);
    };

    load();
  }, [user]);

  const toggleGame = async (gameId: string) => {
    if (!botUserId || toggling) return;
    setToggling(gameId);

    const isSelected = myGameIds.has(gameId);

    if (isSelected) {
      const { error } = await supabase
        .from("booster_games")
        .delete()
        .eq("bot_user_id", botUserId)
        .eq("game_id", gameId);

      if (!error) {
        setMyGameIds((prev) => {
          const next = new Set(prev);
          next.delete(gameId);
          return next;
        });
        toast({ title: "تم إزالة اللعبة من قائمتك" });
      }
    } else {
      const { error } = await supabase
        .from("booster_games")
        .insert({ bot_user_id: botUserId, game_id: gameId });

      if (!error) {
        setMyGameIds((prev) => new Set(prev).add(gameId));
        toast({ title: "تم إضافة اللعبة لقائمتك" });
      }
    }

    setToggling(null);
  };

  return (
    <BoosterLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">ألعابي</h1>
          <p className="text-muted-foreground text-sm mt-1">
            اختر الألعاب التي تستطيع العمل عليها — ستصلك إشعارات الطلبات الجديدة لهذه الألعاب فقط
          </p>
        </div>

        <Badge variant="outline" className="text-xs">
          <Gamepad2 className="h-3 w-3 ml-1" />
          {myGameIds.size} ألعاب مختارة
        </Badge>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : games.length === 0 ? (
          <p className="text-center text-muted-foreground py-10">لا توجد ألعاب متاحة حالياً</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {games.map((game, i) => {
              const selected = myGameIds.has(game.id);
              return (
                <motion.div
                  key={game.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                >
                  <Card
                    className={`cursor-pointer transition-all duration-200 border-2 ${
                      selected
                        ? "border-primary bg-primary/5 shadow-lg shadow-primary/10"
                        : "border-border hover:border-primary/40"
                    }`}
                    onClick={() => toggleGame(game.id)}
                  >
                    <CardContent className="flex items-center gap-4 p-4">
                      {game.image_url ? (
                        <img
                          src={game.image_url}
                          alt={game.name}
                          className="h-12 w-12 rounded-lg object-cover"
                        />
                      ) : (
                        <div className="h-12 w-12 rounded-lg bg-muted flex items-center justify-center">
                          <Gamepad2 className="h-6 w-6 text-muted-foreground" />
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold truncate">{game.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {selected ? "مفعّلة ✓" : "غير مفعّلة"}
                        </p>
                      </div>
                      <Button
                        size="icon"
                        variant={selected ? "default" : "outline"}
                        className="shrink-0"
                        disabled={toggling === game.id}
                      >
                        {toggling === game.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : selected ? (
                          <Check className="h-4 w-4" />
                        ) : (
                          <Plus className="h-4 w-4" />
                        )}
                      </Button>
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </BoosterLayout>
  );
};

export default BoosterGames;
