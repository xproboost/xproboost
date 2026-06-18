import { useEffect, useState } from "react";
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
import { Pencil, Plus, Trash2, Image as ImageIcon, Gamepad2 } from "lucide-react";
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
  const [loading, setLoading] = useState(false);

  const load = async () => {
    const { data } = await supabase
      .from("games")
      .select("id, name, description, image_url, banner_url, is_active")
      .order("name");
    setGames((data as Game[]) || []);
  };

  useEffect(() => { load(); }, []);

  const openAdd = () => { setEditing({ ...empty }); setOpen(true); };
  const openEdit = (g: Game) => { setEditing(g); setOpen(true); };

  const save = async () => {
    if (!editing.name?.trim()) {
      toast({ title: "اسم اللعبة مطلوب", variant: "destructive" });
      return;
    }
    setLoading(true);
    const payload = {
      name: editing.name.trim(),
      description: editing.description || null,
      image_url: editing.image_url || null,
      banner_url: editing.banner_url || null,
      is_active: editing.is_active ?? true,
    };
    const { error } = editing.id
      ? await supabase.from("games").update(payload).eq("id", editing.id)
      : await supabase.from("games").insert(payload);
    setLoading(false);
    if (error) {
      toast({ title: "خطأ", description: error.message, variant: "destructive" });
    } else {
      toast({ title: editing.id ? "تم التحديث" : "تمت الإضافة" });
      setOpen(false);
      load();
    }
  };

  const toggleActive = async (g: Game) => {
    await supabase.from("games").update({ is_active: !g.is_active }).eq("id", g.id);
    load();
  };

  const remove = async (g: Game) => {
    if (!confirm(`حذف لعبة "${g.name}"؟`)) return;
    const { error } = await supabase.from("games").delete().eq("id", g.id);
    if (error) toast({ title: "خطأ", description: error.message, variant: "destructive" });
    else { toast({ title: "تم الحذف" }); load(); }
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
                    <img src={editing.image_url} alt="" className="mt-2 h-16 w-16 rounded-lg object-contain border border-border/40 bg-card p-1" />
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
                    <img src={editing.banner_url} alt="" className="mt-2 w-full aspect-[16/9] rounded-lg object-cover border border-border/40" />
                  )}
                </div>
                <div className="flex items-center justify-between rounded-lg border border-border/40 px-3 py-2">
                  <Label className="m-0">مفعّلة</Label>
                  <Switch
                    checked={editing.is_active ?? true}
                    onCheckedChange={v => setEditing({ ...editing, is_active: v })}
                  />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setOpen(false)}>إلغاء</Button>
                <Button onClick={save} disabled={loading}>{loading ? "..." : "حفظ"}</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">الألعاب ({games.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {games.map(g => {
                const icon = g.image_url || getGameImage(g.name);
                const banner = g.banner_url || getGameBanner(g.name);
                return (
                  <div key={g.id} className="rounded-xl border border-border/40 bg-card overflow-hidden flex flex-col">
                    <div className="relative aspect-[16/9] bg-muted">
                      {banner ? (
                        <img src={banner} alt={g.name} className="w-full h-full object-cover" />
                      ) : (
                        <div className="absolute inset-0 flex items-center justify-center text-muted-foreground">
                          <ImageIcon className="h-8 w-8" />
                        </div>
                      )}
                      <div className="absolute top-2 left-2">
                        <Badge variant={g.is_active ? "default" : "secondary"}>
                          {g.is_active ? "مفعّلة" : "موقوفة"}
                        </Badge>
                      </div>
                    </div>
                    <div className="p-3 flex items-center gap-3">
                      {icon ? (
                        <img src={icon} alt="" className="h-10 w-10 rounded-lg object-contain bg-background p-1 border border-border/40" />
                      ) : (
                        <div className="h-10 w-10 rounded-lg bg-muted flex items-center justify-center"><Gamepad2 className="h-5 w-5 text-muted-foreground" /></div>
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="font-bold truncate">{g.name}</div>
                        <div className="text-[11px] text-muted-foreground truncate">
                          {g.image_url || g.banner_url ? "صور مخصّصة" : "صور افتراضية"}
                        </div>
                      </div>
                    </div>
                    <div className="p-3 pt-0 flex items-center gap-2">
                      <Button size="sm" variant="outline" className="flex-1" onClick={() => openEdit(g)}>
                        <Pencil className="h-3.5 w-3.5 ml-1" /> تعديل
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => toggleActive(g)}>
                        <Switch checked={g.is_active} />
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => remove(g)}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
            {games.length === 0 && (
              <div className="text-center py-12 text-muted-foreground">لا توجد ألعاب بعد — أضف أول لعبة</div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default AdminGames;
