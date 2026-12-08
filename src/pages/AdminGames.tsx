import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import { Pencil, Plus, Trash2, Image as ImageIcon, Gamepad2, RefreshCw } from "lucide-react";
import { getGameImage, getGameBanner } from "@/lib/gameImages";

interface Game {
  id: string;
  name: string;
  description: string | null;
  image_url: string | null;
  banner_url: string | null;
  is_active: boolean;
}

const empty: Partial<Game> = {
  name: "", description: "", image_url: "", banner_url: "", is_active: true,
};

const AdminGames = () => {
  const [games, setGames] = useState<Game[]>([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Partial<Game>>(empty);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [updatingGameId, setUpdatingGameId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    const { data, error } = await supabase
      .from("games")
      .select("id, name, description, image_url, banner_url, is_active")
      .order("name");

    if (error) {
      setLoadError(error.message);
      toast({ title: "تعذر تحميل الألعاب", description: error.message, variant: "destructive" });
    } else {
      setGames((data as Game[]) || []);
    }
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const openAdd = () => { setEditing({ ...empty }); setOpen(true); };
  const openEdit = (game: Game) => { setEditing({ ...game }); setOpen(true); };

  const save = async () => {
    if (!editing.name?.trim()) {
      toast({ title: "اسم اللعبة مطلوب", variant: "destructive" });
      return;
    }

    setSaving(true);
    const payload = {
      name: editing.name.trim(),
      description: editing.description?.trim() || null,
      image_url: editing.image_url?.trim() || null,
      banner_url: editing.banner_url?.trim() || null,
      is_active: editing.is_active ?? true,
    };

    const { error } = editing.id
      ? await supabase.from("games").update(payload).eq("id", editing.id)
      : await supabase.from("games").insert(payload);
    setSaving(false);

    if (error) {
      toast({ title: "خطأ في حفظ اللعبة", description: error.message, variant: "destructive" });
      return;
    }

    toast({ title: editing.id ? "تم تحديث اللعبة" : "تمت إضافة اللعبة" });
    setOpen(false);
    await load();
  };

  const toggleActive = async (game: Game) => {
    setUpdatingGameId(game.id);
    const { error } = await supabase
      .from("games")
      .update({ is_active: !game.is_active })
      .eq("id", game.id);
    setUpdatingGameId(null);

    if (error) {
      toast({ title: "تعذر تغيير حالة اللعبة", description: error.message, variant: "destructive" });
      return;
    }

    toast({ title: game.is_active ? "تم إيقاف اللعبة" : "تم تفعيل اللعبة" });
    await load();
  };

  const remove = async (game: Game) => {
    if (!confirm(`حذف لعبة "${game.name}"؟`)) return;
    const { error } = await supabase.from("games").delete().eq("id", game.id);

    if (error) {
      toast({ title: "تعذر حذف اللعبة", description: error.message, variant: "destructive" });
      return;
    }

    toast({ title: "تم حذف اللعبة" });
    await load();
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Gamepad2 className="h-6 w-6 text-primary" /> إدارة الألعاب والصور
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              تخصيص صورة الأيقونة وصورة البانر لكل لعبة (تُستخدم في صفحة الهبوط وصفحات الألعاب)
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => void load()} disabled={loading}>
              <RefreshCw className={`h-4 w-4 ml-1 ${loading ? "animate-spin" : ""}`} /> تحديث
            </Button>
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button onClick={openAdd}><Plus className="h-4 w-4 ml-1" /> إضافة لعبة</Button>
              </DialogTrigger>
              <DialogContent className="max-w-lg" dir="rtl">
                <DialogHeader>
                  <DialogTitle>{editing.id ? "تعديل لعبة" : "إضافة لعبة جديدة"}</DialogTitle>
                </DialogHeader>
                <div className="space-y-3">
                  <div>
                    <Label>اسم اللعبة *</Label>
                    <Input
                      value={editing.name || ""}
                      onChange={e => setEditing({ ...editing, name: e.target.value })}
                      placeholder="PUBG Mobile"
                    />
                  </div>
                  <div>
                    <Label>الوصف</Label>
                    <Textarea
                      value={editing.description || ""}
                      onChange={e => setEditing({ ...editing, description: e.target.value })}
                      rows={2}
                    />
                  </div>
                  <div>
                    <Label>رابط الأيقونة (image_url)</Label>
                    <Input
                      value={editing.image_url || ""}
                      onChange={e => setEditing({ ...editing, image_url: e.target.value })}
                      placeholder="https://... أو /__l5e/assets-v1/..."
                    />
                    {editing.image_url && (
                      <img src={editing.image_url} alt="معاينة أيقونة اللعبة" className="mt-2 h-16 w-16 rounded-lg object-contain border border-border/40 bg-card p-1" />
                    )}
                  </div>
                  <div>
                    <Label>رابط البانر (banner_url)</Label>
                    <Input
                      value={editing.banner_url || ""}
                      onChange={e => setEditing({ ...editing, banner_url: e.target.value })}
                      placeholder="https://..."
                    />
                    {editing.banner_url && (
                      <img src={editing.banner_url} alt="معاينة بانر اللعبة" className="mt-2 w-full aspect-[16/9] rounded-lg object-cover border border-border/40" />
                    )}
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-border/40 px-3 py-2">
                    <Label className="m-0">مفعّلة</Label>
                    <Switch
                      checked={editing.is_active ?? true}
                      onCheckedChange={value => setEditing({ ...editing, is_active: value })}
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setOpen(false)}>إلغاء</Button>
                  <Button onClick={save} disabled={saving}>{saving ? "جارٍ الحفظ..." : "حفظ"}</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">الألعاب ({games.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="py-12 text-center text-muted-foreground">جارٍ تحميل الألعاب...</div>
            ) : loadError ? (
              <div className="py-12 text-center space-y-3">
                <p className="text-sm text-destructive">تعذر تحميل البيانات: {loadError}</p>
                <Button variant="outline" onClick={() => void load()}>إعادة المحاولة</Button>
              </div>
            ) : games.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">لا توجد ألعاب بعد — أضف أول لعبة</div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {games.map(game => {
                  const icon = game.image_url || getGameImage(game.name);
                  const banner = game.banner_url || getGameBanner(game.name);
                  return (
                    <div key={game.id} className="rounded-xl border border-border/40 bg-card overflow-hidden flex flex-col">
                      <div className="relative aspect-[16/9] bg-muted">
                        {banner ? (
                          <img src={banner} alt={game.name} className="w-full h-full object-cover" />
                        ) : (
                          <div className="absolute inset-0 flex items-center justify-center text-muted-foreground">
                            <ImageIcon className="h-8 w-8" />
                          </div>
                        )}
                        <div className="absolute top-2 left-2">
                          <Badge variant={game.is_active ? "default" : "secondary"}>
                            {game.is_active ? "مفعّلة" : "موقوفة"}
                          </Badge>
                        </div>
                      </div>
                      <div className="p-3 flex items-center gap-3">
                        {icon ? (
                          <img src={icon} alt={`أيقونة ${game.name}`} className="h-10 w-10 rounded-lg object-contain bg-background p-1 border border-border/40" />
                        ) : (
                          <div className="h-10 w-10 rounded-lg bg-muted flex items-center justify-center"><Gamepad2 className="h-5 w-5 text-muted-foreground" /></div>
                        )}
                        <div className="flex-1 min-w-0">
                          <div className="font-bold truncate">{game.name}</div>
                          <div className="text-[11px] text-muted-foreground truncate">
                            {game.image_url || game.banner_url ? "صور مخصّصة" : "صور افتراضية"}
                          </div>
                        </div>
                      </div>
                      <div className="p-3 pt-0 flex items-center gap-2">
                        <Button size="sm" variant="outline" className="flex-1" onClick={() => openEdit(game)}>
                          <Pencil className="h-3.5 w-3.5 ml-1" /> تعديل
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => void toggleActive(game)}
                          disabled={updatingGameId === game.id}
                          aria-label={game.is_active ? "إيقاف اللعبة" : "تفعيل اللعبة"}
                        >
                          <Switch checked={game.is_active} disabled={updatingGameId === game.id} />
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => void remove(game)} aria-label={`حذف ${game.name}`}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default AdminGames;
