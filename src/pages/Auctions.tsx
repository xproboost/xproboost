import { useState, useEffect } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Gavel, Clock, Trophy, Users, Plus } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Progress } from "@/components/ui/progress";
import { useCurrency } from "@/hooks/useCurrency";

const typeLabels: Record<string, string> = { open: "مفتوح", elite: "إليت فقط", vip: "VIP" };
const statusLabels: Record<string, string> = { active: "نشط", ended: "منتهي", cancelled: "ملغي", awarded: "تم التعيين" };

const Auctions = () => {
  const { format } = useCurrency();
  const [auctions, setAuctions] = useState<any[]>([]);
  const [bids, setBids] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [bidsDialog, setBidsDialog] = useState(false);
  const [selectedAuction, setSelectedAuction] = useState<any>(null);
  const [auctionBids, setAuctionBids] = useState<any[]>([]);
  const [form, setForm] = useState({ order_id: "", type: "open", min_bid: 0, hours: 24 });
  const { toast } = useToast();

  const fetchData = async () => {
    const [{ data: a }, { data: o }] = await Promise.all([
      supabase.from("auctions").select("*, orders(id, final_price, packages(name, games(name))), winner:bot_users!auctions_winning_booster_id_fkey(first_name, username)")
        .order("created_at", { ascending: false }),
      supabase.from("orders").select("id, final_price, packages(name)").eq("status", "new"),
    ]);
    setAuctions(a || []);
    setOrders(o || []);
  };

  useEffect(() => { fetchData(); }, []);

  useEffect(() => {
    const timer = setInterval(() => setAuctions(prev => [...prev]), 1000);
    return () => clearInterval(timer);
  }, []);

  const createAuction = async () => {
    if (!form.order_id) { toast({ title: "اختر طلباً", variant: "destructive" }); return; }
    const endsAt = new Date(Date.now() + form.hours * 3600000).toISOString();
    const { error } = await supabase.from("auctions").insert({
      order_id: form.order_id,
      type: form.type,
      min_bid: form.min_bid,
      ends_at: endsAt,
    });
    if (error) { toast({ title: "خطأ", description: error.message, variant: "destructive" }); return; }
    toast({ title: "تم إنشاء المزاد" });
    setCreateOpen(false);
    fetchData();
  };

  const viewBids = async (auction: any) => {
    setSelectedAuction(auction);
    const { data } = await supabase.from("auction_bids")
      .select("*, booster:bot_users!auction_bids_booster_bot_user_id_fkey(first_name, username, telegram_id)")
      .eq("auction_id", auction.id)
      .order("bid_amount", { ascending: true });
    setAuctionBids(data || []);
    setBidsDialog(true);
  };

  const awardBid = async (bid: any) => {
    if (!selectedAuction) return;
    const { error } = await supabase.from("auctions").update({
      status: "awarded",
      current_bid: bid.bid_amount,
      winning_booster_id: bid.booster_bot_user_id,
    }).eq("id", selectedAuction.id);
    if (error) { toast({ title: "خطأ", description: error.message, variant: "destructive" }); return; }
    await supabase.from("orders").update({ status: "in_progress", bot_user_id: bid.booster_bot_user_id }).eq("id", selectedAuction.order_id);
    toast({ title: "تم تعيين المعزز الفائز" });
    setBidsDialog(false);
    fetchData();
  };

  const getTimeLeft = (endsAt: string) => {
    const diff = new Date(endsAt).getTime() - Date.now();
    if (diff <= 0) return "انتهى";
    const h = Math.floor(diff / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    const s = Math.floor((diff % 60000) / 1000);
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const getProgress = (startsAt: string, endsAt: string) => {
    const total = new Date(endsAt).getTime() - new Date(startsAt).getTime();
    const elapsed = Date.now() - new Date(startsAt).getTime();
    return Math.min(100, Math.max(0, (elapsed / total) * 100));
  };

  const activeCount = auctions.filter(a => a.status === "active").length;
  const awardedCount = auctions.filter(a => a.status === "awarded").length;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">نظام المزادات</h1>
            <p className="text-muted-foreground">مزادات الطلبات للمعززين</p>
          </div>
          <Button onClick={() => setCreateOpen(true)}><Plus className="h-4 w-4 ml-2" />مزاد جديد</Button>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Card><CardContent className="flex items-center gap-3 pt-6">
            <Gavel className="h-8 w-8 text-primary" />
            <div><p className="text-sm text-muted-foreground">مزادات نشطة</p><p className="text-2xl font-bold">{activeCount}</p></div>
          </CardContent></Card>
          <Card><CardContent className="flex items-center gap-3 pt-6">
            <Trophy className="h-8 w-8 text-yellow-400" />
            <div><p className="text-sm text-muted-foreground">تم التعيين</p><p className="text-2xl font-bold">{awardedCount}</p></div>
          </CardContent></Card>
          <Card><CardContent className="flex items-center gap-3 pt-6">
            <Users className="h-8 w-8 text-blue-400" />
            <div><p className="text-sm text-muted-foreground">إجمالي المزادات</p><p className="text-2xl font-bold">{auctions.length}</p></div>
          </CardContent></Card>
        </div>

        <Card>
          <CardHeader><CardTitle>المزادات</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>الطلب</TableHead>
                  <TableHead>النوع</TableHead>
                  <TableHead>الحد الأدنى</TableHead>
                  <TableHead>أعلى عرض</TableHead>
                  <TableHead>الوقت المتبقي</TableHead>
                  <TableHead>الحالة</TableHead>
                  <TableHead>إجراء</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {auctions.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell className="font-medium">{a.orders?.packages?.name || a.order_id?.slice(0, 8)}</TableCell>
                    <TableCell><Badge variant="outline">{typeLabels[a.type] || a.type}</Badge></TableCell>
                    <TableCell>${Number(a.min_bid).toFixed(0)}</TableCell>
                    <TableCell className="font-bold text-primary">{a.current_bid ? `$${Number(a.current_bid).toFixed(0)}` : "-"}</TableCell>
                    <TableCell>
                      {a.status === "active" && (
                        <div className="space-y-1">
                          <span className="text-sm font-mono">{getTimeLeft(a.ends_at)}</span>
                          <Progress value={getProgress(a.starts_at, a.ends_at)} className="h-1.5" />
                        </div>
                      )}
                      {a.status !== "active" && "-"}
                    </TableCell>
                    <TableCell>
                      <Badge className={a.status === "active" ? "bg-green-500/20 text-green-400" : a.status === "awarded" ? "bg-blue-500/20 text-blue-400" : ""}>
                        {statusLabels[a.status] || a.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Button size="sm" variant="outline" onClick={() => viewBids(a)}>العروض</Button>
                    </TableCell>
                  </TableRow>
                ))}
                {auctions.length === 0 && (
                  <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground py-8">لا توجد مزادات</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Create Auction Dialog */}
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogContent>
            <DialogHeader><DialogTitle>إنشاء مزاد جديد</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>اختر الطلب</Label>
                <Select value={form.order_id} onValueChange={(v) => setForm({ ...form, order_id: v })}>
                  <SelectTrigger><SelectValue placeholder="اختر طلباً..." /></SelectTrigger>
                  <SelectContent>
                    {orders.map((o) => (
                      <SelectItem key={o.id} value={o.id}>{o.packages?.name || o.id.slice(0, 8)} - ${Number(o.final_price).toFixed(0)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>نوع المزاد</Label>
                <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="open">مفتوح للجميع</SelectItem>
                    <SelectItem value="elite">إليت فقط</SelectItem>
                    <SelectItem value="vip">VIP</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>الحد الأدنى للعرض ($)</Label>
                  <Input type="number" value={form.min_bid} onChange={(e) => setForm({ ...form, min_bid: +e.target.value })} />
                </div>
                <div>
                  <Label>المدة (ساعات)</Label>
                  <Input type="number" value={form.hours} onChange={(e) => setForm({ ...form, hours: +e.target.value })} />
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button onClick={createAuction}>إنشاء المزاد</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Bids Dialog */}
        <Dialog open={bidsDialog} onOpenChange={setBidsDialog}>
          <DialogContent className="max-w-lg">
            <DialogHeader><DialogTitle>عروض المزاد</DialogTitle></DialogHeader>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>المعزز</TableHead>
                  <TableHead>العرض</TableHead>
                  <TableHead>الرسالة</TableHead>
                  <TableHead>إجراء</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {auctionBids.map((b) => (
                  <TableRow key={b.id}>
                    <TableCell>{b.booster?.first_name || b.booster?.username || "-"}</TableCell>
                    <TableCell className="font-bold text-primary">${Number(b.bid_amount).toFixed(0)}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{b.message || "-"}</TableCell>
                    <TableCell>
                      {selectedAuction?.status === "active" && (
                        <Button size="sm" onClick={() => awardBid(b)}>تعيين</Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
                {auctionBids.length === 0 && (
                  <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground py-4">لا توجد عروض بعد</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
};

export default Auctions;
