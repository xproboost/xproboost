import { useState, useMemo } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Star, MessageSquare, TrendingUp, Users, Search, Trash2 } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const Ratings = () => {
  const [search, setSearch] = useState("");
  const [filterStars, setFilterStars] = useState("all");
  const queryClient = useQueryClient();

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from("booster_ratings").delete().eq("id", id);
    if (error) {
      toast.error("فشل حذف التقييم");
    } else {
      toast.success("تم حذف التقييم بنجاح");
      queryClient.invalidateQueries({ queryKey: ["admin-ratings"] });
    }
  };

  const { data: ratings = [], isLoading } = useQuery({
    queryKey: ["admin-ratings"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("booster_ratings")
        .select(`
          *,
          booster:bot_users!booster_ratings_booster_bot_user_id_fkey(username, first_name, last_name, telegram_id),
          client:bot_users!booster_ratings_client_bot_user_id_fkey(username, first_name)
        `)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });

  // Stats
  const stats = useMemo(() => {
    if (!ratings.length) return { total: 0, avg: 0, withComments: 0, boosterCount: 0 };
    const total = ratings.length;
    const avg = ratings.reduce((sum: number, r: any) => sum + r.rating, 0) / total;
    const withComments = ratings.filter((r: any) => r.comment).length;
    const boosterIds = new Set(ratings.map((r: any) => r.booster_bot_user_id));
    return { total, avg: Math.round(avg * 10) / 10, withComments, boosterCount: boosterIds.size };
  }, [ratings]);

  // Per-booster stats
  const boosterStats = useMemo(() => {
    const map: Record<string, { name: string; count: number; sum: number; comments: number }> = {};
    ratings.forEach((r: any) => {
      const id = r.booster_bot_user_id;
      if (!map[id]) {
        const b = r.booster;
        const name = b?.username ? `@${b.username}` : b?.first_name || id.slice(0, 8);
        map[id] = { name, count: 0, sum: 0, comments: 0 };
      }
      map[id].count++;
      map[id].sum += r.rating;
      if (r.comment) map[id].comments++;
    });
    return Object.entries(map)
      .map(([id, s]) => ({ id, ...s, avg: Math.round((s.sum / s.count) * 10) / 10 }))
      .sort((a, b) => b.avg - a.avg || b.count - a.count);
  }, [ratings]);

  // Filtered ratings
  const filtered = useMemo(() => {
    let list = ratings;
    if (filterStars !== "all") {
      list = list.filter((r: any) => r.rating === parseInt(filterStars));
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((r: any) => {
        const boosterName = r.booster?.username || r.booster?.first_name || "";
        const clientName = r.client?.username || r.client?.first_name || "";
        const comment = r.comment || "";
        return boosterName.toLowerCase().includes(q) || clientName.toLowerCase().includes(q) || comment.toLowerCase().includes(q);
      });
    }
    return list;
  }, [ratings, filterStars, search]);

  const renderStars = (count: number) => (
    <span className="inline-flex gap-0.5">
      {Array.from({ length: 5 }, (_, i) => (
        <Star key={i} className={`h-4 w-4 ${i < count ? "fill-yellow-400 text-yellow-400" : "text-muted-foreground/30"}`} />
      ))}
    </span>
  );

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-foreground">⭐ التقييمات والمراجعات</h1>

        {/* Stats Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="border-border/50 bg-card/80">
            <CardContent className="p-4 text-center">
              <Star className="h-8 w-8 mx-auto mb-2 text-yellow-400 fill-yellow-400" />
              <div className="text-2xl font-bold text-foreground">{stats.total}</div>
              <div className="text-xs text-muted-foreground">إجمالي التقييمات</div>
            </CardContent>
          </Card>
          <Card className="border-border/50 bg-card/80">
            <CardContent className="p-4 text-center">
              <TrendingUp className="h-8 w-8 mx-auto mb-2 text-primary" />
              <div className="text-2xl font-bold text-foreground">{stats.avg}/5</div>
              <div className="text-xs text-muted-foreground">متوسط التقييم</div>
            </CardContent>
          </Card>
          <Card className="border-border/50 bg-card/80">
            <CardContent className="p-4 text-center">
              <MessageSquare className="h-8 w-8 mx-auto mb-2 text-accent-foreground" />
              <div className="text-2xl font-bold text-foreground">{stats.withComments}</div>
              <div className="text-xs text-muted-foreground">تقييمات بتعليق</div>
            </CardContent>
          </Card>
          <Card className="border-border/50 bg-card/80">
            <CardContent className="p-4 text-center">
              <Users className="h-8 w-8 mx-auto mb-2 text-secondary-foreground" />
              <div className="text-2xl font-bold text-foreground">{stats.boosterCount}</div>
              <div className="text-xs text-muted-foreground">معززين تم تقييمهم</div>
            </CardContent>
          </Card>
        </div>

        {/* Booster Rankings */}
        {boosterStats.length > 0 && (
          <Card className="border-border/50 bg-card/80">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">🏆 ترتيب المعززين حسب التقييم</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {boosterStats.slice(0, 10).map((b, i) => (
                  <div key={b.id} className="flex items-center justify-between rounded-lg border border-border/30 bg-background/50 px-4 py-2.5">
                    <div className="flex items-center gap-3">
                      <span className="text-lg font-bold text-muted-foreground w-6 text-center">
                        {i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `${i + 1}`}
                      </span>
                      <span className="font-medium text-foreground">{b.name}</span>
                    </div>
                    <div className="flex items-center gap-4 text-sm">
                      <span className="flex items-center gap-1">
                        {renderStars(Math.round(b.avg))}
                        <span className="text-muted-foreground mr-1">{b.avg}</span>
                      </span>
                      <Badge variant="secondary">{b.count} تقييم</Badge>
                      {b.comments > 0 && (
                        <Badge variant="outline">{b.comments} تعليق</Badge>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="بحث بالاسم أو التعليق..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pr-10 bg-card/80 border-border/50"
            />
          </div>
          <Select value={filterStars} onValueChange={setFilterStars}>
            <SelectTrigger className="w-40 bg-card/80 border-border/50">
              <SelectValue placeholder="كل النجوم" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">كل النجوم</SelectItem>
              <SelectItem value="5">⭐⭐⭐⭐⭐ (5)</SelectItem>
              <SelectItem value="4">⭐⭐⭐⭐ (4)</SelectItem>
              <SelectItem value="3">⭐⭐⭐ (3)</SelectItem>
              <SelectItem value="2">⭐⭐ (2)</SelectItem>
              <SelectItem value="1">⭐ (1)</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Ratings List */}
        {isLoading ? (
          <div className="flex justify-center py-12">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          </div>
        ) : filtered.length === 0 ? (
          <Card className="border-border/50 bg-card/80">
            <CardContent className="py-12 text-center text-muted-foreground">
              لا توجد تقييمات حتى الآن
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {filtered.map((r: any) => {
              const boosterName = r.booster?.username ? `@${r.booster.username}` : r.booster?.first_name || "—";
              const clientName = r.client?.username ? `@${r.client.username}` : r.client?.first_name || "عميل";
              return (
                <Card key={r.id} className="border-border/50 bg-card/80">
                  <CardContent className="p-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          {renderStars(r.rating)}
                          <span className="text-sm text-muted-foreground">({r.rating}/5)</span>
                        </div>
                        <div className="text-sm">
                          <span className="text-muted-foreground">المعزز:</span>{" "}
                          <span className="font-medium text-foreground">{boosterName}</span>
                          <span className="mx-2 text-muted-foreground">←</span>
                          <span className="text-muted-foreground">العميل:</span>{" "}
                          <span className="font-medium text-foreground">{clientName}</span>
                        </div>
                        {r.comment && (
                          <div className="mt-2 rounded-md bg-muted/50 px-3 py-2 text-sm text-foreground">
                            💬 {r.comment}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="text-xs text-muted-foreground whitespace-nowrap">
                          {new Date(r.created_at).toLocaleDateString("ar-EG", {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </div>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10">
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>حذف التقييم</AlertDialogTitle>
                              <AlertDialogDescription>
                                هل أنت متأكد من حذف هذا التقييم؟ لا يمكن التراجع عن هذا الإجراء.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>إلغاء</AlertDialogCancel>
                              <AlertDialogAction onClick={() => handleDelete(r.id)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                                حذف
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default Ratings;
