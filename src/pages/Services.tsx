import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "@/hooks/use-toast";
import { Pencil, Plus, Trash2, Zap, TrendingUp, DollarSign, RefreshCw } from "lucide-react";
import ServiceFormDialog from "@/components/services/ServiceFormDialog";
import { useCurrency } from "@/hooks/useCurrency";

const serviceTypeLabels: Record<string, string> = {
  rank_boost: "🏆 تعزيز رانك",
  trophy_push: "🎯 دفع كؤوس",
  coaching: "🎓 تدريب",
  accounts: "🛒 حسابات",
  farming: "⛏️ تجميع",
  challenge: "⚔️ تحديات",
  placement: "📋 تصنيف",
  event: "🎪 فعاليات",
};

const pricingTypeLabels: Record<string, string> = {
  fixed: "ثابت",
  perUnit: "لكل وحدة",
  range: "نطاق",
};

const Services = () => {
  const { format } = useCurrency();
  const [services, setServices] = useState<any[]>([]);
  const [games, setGames] = useState<any[]>([]);
  const [selectedGame, setSelectedGame] = useState("all");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    const [gamesRes, servicesRes] = await Promise.all([
      supabase.from("games").select("id, name").eq("is_active", true).order("name"),
      supabase.from("services").select("*, games(name)").order("sort_order").order("created_at"),
    ]);
    const error = gamesRes.error || servicesRes.error;
    if (error) {
      setLoadError(error.message);
      toast({ title: "تعذر تحميل الخدمات", description: error.message, variant: "destructive" });
    } else {
      setGames(gamesRes.data || []);
      setServices(servicesRes.data || []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const openAdd = () => {
    setEditing(null);
    setOpen(true);
  };

  const openEdit = (s: any) => {
    setEditing(s);
    setOpen(true);
  };


  const toggleService = async (id: string, active: boolean) => {
    setUpdatingId(id);
    const { error } = await supabase.from("services").update({ is_active: active }).eq("id", id);
    setUpdatingId(null);
    if (error) {
      toast({ title: "تعذر تغيير حالة الخدمة", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: active ? "تم تفعيل الخدمة" : "تم إيقاف الخدمة" });
    await fetchData();
  };

  const deleteService = async (id: string) => {
    if (!confirm("تأكيد حذف الخدمة؟")) return;
    const { error } = await supabase.from("services").delete().eq("id", id);
    if (error) toast({ title: "خطأ", description: error.message, variant: "destructive" });
    else {
      toast({ title: "تم الحذف" });
      await fetchData();
    }
  };

  const filtered = selectedGame === "all" ? services : services.filter((s: any) => s.game_id === selectedGame);

  const grouped = filtered.reduce((acc: Record<string, any[]>, s: any) => {
    const key = s.games?.name || "Unknown";
    if (!acc[key]) acc[key] = [];
    acc[key].push(s);
    return acc;
  }, {});

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-3xl font-bold">إدارة الخدمات والأسعار</h1>
            <p className="text-muted-foreground">نظام تسعير ديناميكي – التعديل بدون كود</p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Button variant="outline" onClick={() => void fetchData()} disabled={loading} className="gap-2">
              <RefreshCw size={15} className={loading ? "animate-spin" : ""} /> تحديث
            </Button>
            <Select value={selectedGame} onValueChange={setSelectedGame}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="كل الألعاب" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">كل الألعاب</SelectItem>
                {games.map((g) => (
                  <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button onClick={openAdd} className="gap-2">
              <Plus size={16} /> إضافة خدمة
            </Button>
          </div>
        </div>

        <ServiceFormDialog
          open={open}
          onOpenChange={setOpen}
          editing={editing}
          games={games}
          onSaved={fetchData}
        />


        {loading && services.length === 0 ? (
          <Card><CardContent className="py-10 text-center text-muted-foreground">جارٍ تحميل الخدمات...</CardContent></Card>
        ) : loadError && services.length === 0 ? (
          <Card><CardContent className="py-10 text-center space-y-3">
            <p className="text-sm text-destructive">تعذر تحميل البيانات: {loadError}</p>
            <Button variant="outline" onClick={() => void fetchData()}>إعادة المحاولة</Button>
          </CardContent></Card>
        ) : null}

        {/* Stats */}
        <div className="grid grid-cols-3 gap-4">
          <Card className="border-primary/30 bg-primary/5">
            <CardContent className="p-4 flex items-center gap-3">
              <Zap className="text-primary" size={28} />
              <div>
                <p className="text-muted-foreground text-xs">إجمالي الخدمات</p>
                <p className="text-2xl font-bold">{services.length}</p>
              </div>
            </CardContent>
          </Card>
          <Card className="border-gaming-green/30 bg-gaming-green/5">
            <CardContent className="p-4 flex items-center gap-3">
              <TrendingUp className="text-gaming-green" size={28} />
              <div>
                <p className="text-muted-foreground text-xs">خدمات نشطة</p>
                <p className="text-2xl font-bold">{services.filter((s) => s.is_active).length}</p>
              </div>
            </CardContent>
          </Card>
          <Card className="border-gaming-orange/30 bg-gaming-orange/5">
            <CardContent className="p-4 flex items-center gap-3">
              <DollarSign className="text-gaming-orange" size={28} />
              <div>
                <p className="text-muted-foreground text-xs">متوسط العمولة</p>
                <p className="text-2xl font-bold">
                  {services.length ? (services.reduce((a, s) => a + +s.commission_rate, 0) / services.length).toFixed(1) : 0}%
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Tables per game */}
        {!loading && !loadError && services.length === 0 ? (
          <Card><CardContent className="py-10 text-center text-muted-foreground">لا توجد خدمات مسجلة بعد. أضف أول خدمة للبدء.</CardContent></Card>
        ) : null}
        {(Object.entries(grouped) as [string, any[]][]).map(([gameName, gameServices]) => (
          <Card key={gameName} className="border-border/50 bg-card/80">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg flex items-center gap-2">
                <span className="text-primary">🎮</span> {gameName}
                <Badge variant="secondary" className="text-xs">{gameServices.length} خدمة</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>الخدمة</TableHead>
                    <TableHead>النوع</TableHead>
                    <TableHead>التسعير</TableHead>
                    <TableHead>السعر الأساسي</TableHead>
                    <TableHead>النطاق</TableHead>
                    <TableHead>العمولة</TableHead>
                    <TableHead>الصعوبة</TableHead>
                    <TableHead>ديناميكي</TableHead>
                    <TableHead>الحالة</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {gameServices.map((s) => (
                    <TableRow key={s.id} className={!s.is_active ? "opacity-50" : ""}>
                      <TableCell className="font-medium text-sm">{s.name}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-xs">{serviceTypeLabels[s.service_type] || s.service_type}</Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">{pricingTypeLabels[s.pricing_type]}</TableCell>
                      <TableCell className="font-mono text-gaming-green">{format(Number(s.base_price))}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {format(Number(s.min_price))} {s.max_price !== null && s.max_price !== undefined ? `– ${format(Number(s.max_price))}` : ""}
                      </TableCell>
                      <TableCell>
                        <Badge className="bg-gaming-orange/20 text-gaming-orange border-0">{s.commission_rate}%</Badge>
                      </TableCell>
                      <TableCell className="text-xs">×{+s.difficulty_multiplier}</TableCell>
                      <TableCell>
                        {s.is_dynamic ? <Badge className="bg-primary/20 text-primary border-0 text-xs">ديناميكي</Badge> : <span className="text-muted-foreground text-xs">ثابت</span>}
                      </TableCell>
                      <TableCell>
                        <Switch checked={s.is_active} disabled={updatingId === s.id} onCheckedChange={(v) => toggleService(s.id, v)} />
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => openEdit(s)}>
                            <Pencil size={13} />
                          </Button>
                          <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => deleteService(s.id)}>
                            <Trash2 size={13} />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        ))}
      </div>
    </DashboardLayout>
  );
};

export default Services;
