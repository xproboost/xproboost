import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "@/hooks/use-toast";
import { Pencil, Plus, Trash2, Zap, TrendingUp, DollarSign } from "lucide-react";

const serviceTypeLabels: Record<string, string> = {
  rank_boost: "🏆 Rank Boost",
  trophy_push: "🎯 Trophy Push",
  coaching: "🎓 Coaching",
  accounts: "🛒 Accounts",
  farming: "⛏️ Farming",
  challenge: "⚔️ Challenge",
  placement: "📋 Placement",
  event: "🎪 Event",
};

const pricingTypeLabels: Record<string, string> = {
  fixed: "ثابت",
  perUnit: "لكل وحدة",
  range: "نطاق",
};

const emptyForm = {
  game_id: "",
  name: "",
  service_type: "rank_boost",
  pricing_type: "fixed",
  base_price: 0,
  min_price: 0,
  max_price: 0,
  unit_label: "rank",
  commission_rate: 15,
  difficulty_multiplier: 1.0,
  is_dynamic: true,
  is_active: true,
  sort_order: 0,
};

const Services = () => {
  const [services, setServices] = useState<any[]>([]);
  const [games, setGames] = useState<any[]>([]);
  const [selectedGame, setSelectedGame] = useState("all");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState({ ...emptyForm });

  const fetchData = async () => {
    const [{ data: gamesData }, { data: servicesData }] = await Promise.all([
      supabase.from("games").select("id, name").eq("is_active", true).order("name"),
      supabase
        .from("services")
        .select("*, games(name)")
        .order("sort_order")
        .order("created_at"),
    ]);
    setGames(gamesData || []);
    setServices(servicesData || []);
  };

  useEffect(() => {
    fetchData();
  }, []);

  const openAdd = () => {
    setEditing(null);
    setForm({ ...emptyForm });
    setOpen(true);
  };

  const openEdit = (s: any) => {
    setEditing(s);
    setForm({
      game_id: s.game_id,
      name: s.name,
      service_type: s.service_type,
      pricing_type: s.pricing_type,
      base_price: s.base_price,
      min_price: s.min_price,
      max_price: s.max_price || 0,
      unit_label: s.unit_label || "rank",
      commission_rate: s.commission_rate,
      difficulty_multiplier: s.difficulty_multiplier,
      is_dynamic: s.is_dynamic,
      is_active: s.is_active,
      sort_order: s.sort_order,
    });
    setOpen(true);
  };

  const saveService = async () => {
    if (!form.game_id || !form.name) {
      toast({ title: "خطأ", description: "يرجى ملء جميع الحقول المطلوبة", variant: "destructive" });
      return;
    }
    const payload = {
      ...form,
      max_price: form.max_price || null,
    };
    const { error } = editing
      ? await supabase.from("services").update(payload).eq("id", editing.id)
      : await supabase.from("services").insert(payload);

    if (error) {
      toast({ title: "خطأ", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "تم الحفظ", description: editing ? "تم تعديل الخدمة" : "تمت إضافة الخدمة" });
    setOpen(false);
    fetchData();
  };

  const toggleService = async (id: string, active: boolean) => {
    await supabase.from("services").update({ is_active: active }).eq("id", id);
    fetchData();
  };

  const deleteService = async (id: string) => {
    const { error } = await supabase.from("services").delete().eq("id", id);
    if (error) toast({ title: "خطأ", description: error.message, variant: "destructive" });
    else {
      toast({ title: "تم الحذف" });
      fetchData();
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
          <div className="flex gap-3">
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
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button onClick={openAdd} className="gap-2">
                  <Plus size={16} /> إضافة خدمة
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>{editing ? "تعديل الخدمة" : "إضافة خدمة جديدة"}</DialogTitle>
                </DialogHeader>
                <div className="space-y-4 pt-2">
                  {/* Game */}
                  <div className="space-y-1">
                    <Label>اللعبة *</Label>
                    <Select value={form.game_id} onValueChange={(v) => setForm({ ...form, game_id: v })}>
                      <SelectTrigger><SelectValue placeholder="اختر اللعبة" /></SelectTrigger>
                      <SelectContent>
                        {games.map((g) => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  {/* Name */}
                  <div className="space-y-1">
                    <Label>اسم الخدمة *</Label>
                    <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Rank Boost – Bronze → Gold" />
                  </div>
                  {/* Service Type */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label>نوع الخدمة</Label>
                      <Select value={form.service_type} onValueChange={(v) => setForm({ ...form, service_type: v })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {Object.entries(serviceTypeLabels).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label>نوع التسعير</Label>
                      <Select value={form.pricing_type} onValueChange={(v) => setForm({ ...form, pricing_type: v })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="fixed">ثابت Fixed</SelectItem>
                          <SelectItem value="perUnit">لكل وحدة perUnit</SelectItem>
                          <SelectItem value="range">نطاق Range</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  {/* Prices */}
                  <div className="grid grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <Label>السعر الأساسي $</Label>
                      <Input type="number" step="0.5" min="0" value={form.base_price} onChange={(e) => setForm({ ...form, base_price: +e.target.value })} />
                    </div>
                    <div className="space-y-1">
                      <Label>الحد الأدنى $</Label>
                      <Input type="number" step="0.5" min="0" value={form.min_price} onChange={(e) => setForm({ ...form, min_price: +e.target.value })} />
                    </div>
                    <div className="space-y-1">
                      <Label>الحد الأقصى $</Label>
                      <Input type="number" step="0.5" min="0" value={form.max_price} onChange={(e) => setForm({ ...form, max_price: +e.target.value })} />
                    </div>
                  </div>
                  {/* Unit + commission + difficulty */}
                  <div className="grid grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <Label>وحدة القياس</Label>
                      <Input value={form.unit_label} onChange={(e) => setForm({ ...form, unit_label: e.target.value })} placeholder="rank / hour / star" />
                    </div>
                    <div className="space-y-1">
                      <Label>عمولة % (15-20)</Label>
                      <Input type="number" step="1" min="0" max="100" value={form.commission_rate} onChange={(e) => setForm({ ...form, commission_rate: +e.target.value })} />
                    </div>
                    <div className="space-y-1">
                      <Label>معامل الصعوبة</Label>
                      <Input type="number" step="0.1" min="1" max="3" value={form.difficulty_multiplier} onChange={(e) => setForm({ ...form, difficulty_multiplier: +e.target.value })} />
                    </div>
                  </div>
                  {/* Toggles */}
                  <div className="flex gap-6">
                    <div className="flex items-center gap-2">
                      <Switch checked={form.is_dynamic} onCheckedChange={(v) => setForm({ ...form, is_dynamic: v })} />
                      <Label>تسعير ديناميكي</Label>
                    </div>
                    <div className="flex items-center gap-2">
                      <Switch checked={form.is_active} onCheckedChange={(v) => setForm({ ...form, is_active: v })} />
                      <Label>نشط</Label>
                    </div>
                  </div>
                  <Button onClick={saveService} className="w-full">حفظ الخدمة</Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </div>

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
                      <TableCell className="font-mono text-gaming-green">${+s.base_price}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        ${+s.min_price} {s.max_price ? `– $${+s.max_price}` : ""}
                      </TableCell>
                      <TableCell>
                        <Badge className="bg-gaming-orange/20 text-gaming-orange border-0">{s.commission_rate}%</Badge>
                      </TableCell>
                      <TableCell className="text-xs">×{+s.difficulty_multiplier}</TableCell>
                      <TableCell>
                        {s.is_dynamic ? <Badge className="bg-primary/20 text-primary border-0 text-xs">ديناميكي</Badge> : <span className="text-muted-foreground text-xs">ثابت</span>}
                      </TableCell>
                      <TableCell>
                        <Switch checked={s.is_active} onCheckedChange={(v) => toggleService(s.id, v)} />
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
