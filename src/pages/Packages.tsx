import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import { Plus, Pencil, Trash2, Gamepad2, RefreshCw } from "lucide-react";
import { getGameImage } from "@/lib/gameImages";
import { useCurrency } from "@/hooks/useCurrency";

const Packages = () => {
  const { format } = useCurrency();
  const [games, setGames] = useState<any[]>([]);
  const [packages, setPackages] = useState<any[]>([]);
  const [gameDialog, setGameDialog] = useState(false);
  const [packageDialog, setPackageDialog] = useState(false);
  const [editingGame, setEditingGame] = useState<any>(null);
  const [editingPackage, setEditingPackage] = useState<any>(null);
  const [gameName, setGameName] = useState("");
  const [gameDesc, setGameDesc] = useState("");
  const [pkgName, setPkgName] = useState("");
  const [pkgDesc, setPkgDesc] = useState("");
  const [pkgPrice, setPkgPrice] = useState("");
  const [pkgGameId, setPkgGameId] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    const [gamesRes, pkgRes] = await Promise.all([
      supabase.from("games").select("*").order("created_at", { ascending: false }),
      supabase.from("packages").select("*, games(name)").order("created_at", { ascending: false }),
    ]);
    const error = gamesRes.error || pkgRes.error;
    if (error) {
      setLoadError(error.message);
      toast({ title: "تعذر تحميل الكتالوج", description: error.message, variant: "destructive" });
    } else {
      setGames(gamesRes.data || []);
      setPackages(pkgRes.data || []);
    }
    setLoading(false);
  }, []);

  useEffect(() => { void fetchData(); }, [fetchData]);

  const saveGame = async () => {
    if (!gameName.trim()) {
      toast({ title: "اسم اللعبة مطلوب", variant: "destructive" });
      return;
    }
    setSaving(true);
    const result = editingGame
      ? await supabase.from("games").update({ name: gameName.trim(), description: gameDesc.trim() || null }).eq("id", editingGame.id)
      : await supabase.from("games").insert({ name: gameName.trim(), description: gameDesc.trim() || null });
    setSaving(false);
    if (result.error) {
      toast({ title: "تعذر حفظ اللعبة", description: result.error.message, variant: "destructive" });
      return;
    }
    setGameDialog(false);
    setEditingGame(null);
    setGameName("");
    setGameDesc("");
    toast({ title: "تم حفظ اللعبة" });
    await fetchData();
  };

  const savePackage = async () => {
    const price = Number(pkgPrice);
    if (!pkgGameId || !pkgName.trim() || !Number.isFinite(price) || price <= 0) {
      toast({ title: "راجع بيانات الباقة", description: "اختر اللعبة واكتب اسمًا وسعرًا أكبر من صفر.", variant: "destructive" });
      return;
    }
    const data = { name: pkgName.trim(), description: pkgDesc.trim() || null, price, game_id: pkgGameId };
    setSaving(true);
    const result = editingPackage
      ? await supabase.from("packages").update(data).eq("id", editingPackage.id)
      : await supabase.from("packages").insert(data);
    setSaving(false);
    if (result.error) {
      toast({ title: "تعذر حفظ الباقة", description: result.error.message, variant: "destructive" });
      return;
    }
    setPackageDialog(false);
    setEditingPackage(null);
    setPkgName(""); setPkgDesc(""); setPkgPrice(""); setPkgGameId("");
    toast({ title: "تم حفظ الباقة" });
    await fetchData();
  };

  const toggleGame = async (id: string, active: boolean) => {
    setUpdatingId(id);
    const { error } = await supabase.from("games").update({ is_active: active }).eq("id", id);
    setUpdatingId(null);
    if (error) toast({ title: "تعذر تغيير حالة اللعبة", description: error.message, variant: "destructive" });
    else { toast({ title: active ? "تم تفعيل اللعبة" : "تم إيقاف اللعبة" }); await fetchData(); }
  };

  const togglePackage = async (id: string, active: boolean) => {
    setUpdatingId(id);
    const { error } = await supabase.from("packages").update({ is_active: active }).eq("id", id);
    setUpdatingId(null);
    if (error) toast({ title: "تعذر تغيير حالة الباقة", description: error.message, variant: "destructive" });
    else { toast({ title: active ? "تم تفعيل الباقة" : "تم إيقاف الباقة" }); await fetchData(); }
  };

  const deleteGame = async (id: string) => {
    if (!confirm("حذف اللعبة؟ قد يمنعك النظام إذا كانت مرتبطة بخدمات أو طلبات.")) return;
    const { error } = await supabase.from("games").delete().eq("id", id);
    if (error) toast({ title: "تعذر حذف اللعبة", description: error.message, variant: "destructive" });
    else { toast({ title: "تم حذف اللعبة" }); await fetchData(); }
  };

  const deletePackage = async (id: string) => {
    if (!confirm("تأكيد حذف الباقة؟")) return;
    const { error } = await supabase.from("packages").delete().eq("id", id);
    if (error) toast({ title: "تعذر حذف الباقة", description: error.message, variant: "destructive" });
    else { toast({ title: "تم حذف الباقة" }); await fetchData(); }
  };

  const openEditGame = (game: any) => {
    setEditingGame(game);
    setGameName(game.name);
    setGameDesc(game.description || "");
    setGameDialog(true);
  };

  const openEditPackage = (pkg: any) => {
    setEditingPackage(pkg);
    setPkgName(pkg.name);
    setPkgDesc(pkg.description || "");
    setPkgPrice(String(pkg.price));
    setPkgGameId(pkg.game_id);
    setPackageDialog(true);
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="font-display text-3xl font-bold">الألعاب والباقات</h1><Button variant="outline" onClick={() => void fetchData()} disabled={loading}><RefreshCw className={`h-4 w-4 ml-2 ${loading ? "animate-spin" : ""}`} /> تحديث</Button></div>
        {loading && games.length === 0 && packages.length === 0 ? <p className="text-center text-muted-foreground py-6">جارٍ تحميل الكتالوج...</p> : null}
        {loadError && games.length === 0 && packages.length === 0 ? <Card><CardContent className="py-8 text-center space-y-3"><p className="text-sm text-destructive">تعذر تحميل البيانات: {loadError}</p><Button variant="outline" onClick={() => void fetchData()}>إعادة المحاولة</Button></CardContent></Card> : null}

        {/* Games */}
        <Card className="border-border/50 bg-card/80">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="font-display text-xl">الألعاب</CardTitle>
            <Dialog open={gameDialog} onOpenChange={(o) => { setGameDialog(o); if (!o) { setEditingGame(null); setGameName(""); setGameDesc(""); } }}>
              <DialogTrigger asChild>
                <Button size="sm"><Plus className="h-4 w-4" /> إضافة لعبة</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>{editingGame ? "تعديل اللعبة" : "إضافة لعبة جديدة"}</DialogTitle></DialogHeader>
                <div className="space-y-4">
                  <div><Label>اسم اللعبة</Label><Input value={gameName} onChange={(e) => setGameName(e.target.value)} /></div>
                  <div><Label>الوصف</Label><Textarea value={gameDesc} onChange={(e) => setGameDesc(e.target.value)} /></div>
                  <Button onClick={saveGame} className="w-full" disabled={saving}>{saving ? "جارٍ الحفظ..." : "حفظ"}</Button>
                </div>
              </DialogContent>
            </Dialog>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {games.map((game) => (
                <div key={game.id} className="flex items-center justify-between rounded-lg bg-secondary/50 p-4">
                  <div className="flex items-center gap-3">
                    {getGameImage(game.name) ? (
                      <img src={getGameImage(game.name)!} alt={game.name} className="h-10 w-10 rounded-lg object-contain" />
                    ) : (
                      <Gamepad2 className="h-5 w-5 text-primary" />
                    )}
                    <div>
                      <p className="font-medium">{game.name}</p>
                      <p className="text-xs text-muted-foreground">{game.description}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch checked={game.is_active} disabled={updatingId === game.id} onCheckedChange={(v) => toggleGame(game.id, v)} />
                    <Button variant="ghost" size="icon" onClick={() => openEditGame(game)}><Pencil className="h-4 w-4" /></Button>
                    <Button variant="ghost" size="icon" onClick={() => deleteGame(game.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                  </div>
                </div>
              ))}
              {games.length === 0 && <p className="text-muted-foreground col-span-full text-center py-4">لا توجد ألعاب</p>}
            </div>
          </CardContent>
        </Card>

        {/* Packages */}
        <Card className="border-border/50 bg-card/80">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="font-display text-xl">الباقات</CardTitle>
            <Dialog open={packageDialog} onOpenChange={(o) => { setPackageDialog(o); if (!o) { setEditingPackage(null); setPkgName(""); setPkgDesc(""); setPkgPrice(""); setPkgGameId(""); } }}>
              <DialogTrigger asChild>
                <Button size="sm"><Plus className="h-4 w-4" /> إضافة باقة</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>{editingPackage ? "تعديل الباقة" : "إضافة باقة جديدة"}</DialogTitle></DialogHeader>
                <div className="space-y-4">
                  <div>
                    <Label>اللعبة</Label>
                    <Select value={pkgGameId} onValueChange={setPkgGameId}>
                      <SelectTrigger><SelectValue placeholder="اختر اللعبة" /></SelectTrigger>
                      <SelectContent>{games.map((g) => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div><Label>اسم الباقة</Label><Input value={pkgName} onChange={(e) => setPkgName(e.target.value)} /></div>
                  <div><Label>الوصف</Label><Textarea value={pkgDesc} onChange={(e) => setPkgDesc(e.target.value)} /></div>
                  <div><Label>السعر الأساسي (USD — يتم تحويله حسب العملة المختارة)</Label><Input type="number" value={pkgPrice} onChange={(e) => setPkgPrice(e.target.value)} dir="ltr" /></div>
                  <Button onClick={savePackage} className="w-full" disabled={saving}>{saving ? "جارٍ الحفظ..." : "حفظ"}</Button>
                </div>
              </DialogContent>
            </Dialog>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 md:grid-cols-2">
              {packages.map((pkg) => (
                <div key={pkg.id} className="flex items-center justify-between rounded-lg bg-secondary/50 p-4">
                  <div>
                    <p className="font-medium">{pkg.name}</p>
                    <p className="text-xs text-muted-foreground">{pkg.games?.name} • {format(pkg.price)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch checked={pkg.is_active} disabled={updatingId === pkg.id} onCheckedChange={(v) => togglePackage(pkg.id, v)} />
                    <Button variant="ghost" size="icon" onClick={() => openEditPackage(pkg)}><Pencil className="h-4 w-4" /></Button>
                    <Button variant="ghost" size="icon" onClick={() => deletePackage(pkg.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                  </div>
                </div>
              ))}
              {packages.length === 0 && <p className="text-muted-foreground col-span-full text-center py-4">لا توجد باقات</p>}
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default Packages;
