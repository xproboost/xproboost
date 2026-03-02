import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { toast } from "@/hooks/use-toast";
import { Brain, ShieldAlert, Loader2, Trophy, AlertTriangle, CheckCircle, XCircle } from "lucide-react";

const riskColors: Record<string, string> = {
  low: "bg-green-500/20 text-green-400",
  medium: "bg-yellow-500/20 text-yellow-400",
  high: "bg-orange-500/20 text-orange-400",
  critical: "bg-destructive/20 text-destructive",
};

const severityIcons: Record<string, any> = {
  low: CheckCircle,
  medium: AlertTriangle,
  high: XCircle,
};

const AIEngine = () => {
  const [orderId, setOrderId] = useState("");
  const [matchResult, setMatchResult] = useState<any>(null);
  const [fraudReport, setFraudReport] = useState<any>(null);
  const [loadingMatch, setLoadingMatch] = useState(false);
  const [loadingFraud, setLoadingFraud] = useState(false);

  const runMatch = async () => {
    if (!orderId.trim()) {
      toast({ title: "خطأ", description: "أدخل رقم الطلب", variant: "destructive" });
      return;
    }
    setLoadingMatch(true);
    setMatchResult(null);
    try {
      const { data, error } = await supabase.functions.invoke("ai-engine", {
        body: { action: "match_booster", order_id: orderId.trim() },
      });
      if (error) throw error;
      setMatchResult(data);
    } catch (e: any) {
      toast({ title: "خطأ", description: e.message || "فشل في المطابقة", variant: "destructive" });
    } finally {
      setLoadingMatch(false);
    }
  };

  const runFraudScan = async () => {
    setLoadingFraud(true);
    setFraudReport(null);
    try {
      const { data, error } = await supabase.functions.invoke("ai-engine", {
        body: { action: "fraud_scan" },
      });
      if (error) throw error;
      setFraudReport(data);
    } catch (e: any) {
      toast({ title: "خطأ", description: e.message || "فشل في الفحص", variant: "destructive" });
    } finally {
      setLoadingFraud(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-3xl font-bold">🧠 محرك الذكاء الاصطناعي</h1>
          <p className="text-muted-foreground">مطابقة ذكية للمعززين وكشف الاحتيال تلقائياً</p>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Smart Matching */}
          <Card className="border-border/50 bg-card/80">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Brain className="h-5 w-5 text-primary" />
                المطابقة الذكية
              </CardTitle>
              <CardDescription>أدخل رقم طلب لإيجاد أفضل معزز</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-2">
                <Input
                  placeholder="أدخل UUID الطلب..."
                  value={orderId}
                  onChange={(e) => setOrderId(e.target.value)}
                  dir="ltr"
                />
                <Button onClick={runMatch} disabled={loadingMatch}>
                  {loadingMatch ? <Loader2 className="h-4 w-4 animate-spin" /> : "تحليل"}
                </Button>
              </div>

              {matchResult && (
                <div className="space-y-3">
                  <div className="rounded-lg bg-muted/50 p-3">
                    <p className="text-sm font-medium">
                      🎮 {matchResult.order_summary?.game} — {matchResult.order_summary?.service} — ${matchResult.order_summary?.price}
                    </p>
                  </div>
                  <div className="space-y-2">
                    {(matchResult.rankings || []).map((r: any, i: number) => (
                      <div
                        key={r.booster_id}
                        className="flex items-center gap-3 rounded-lg border border-border/50 p-3 transition-colors hover:bg-muted/30"
                      >
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/20 text-sm font-bold text-primary">
                          {i + 1}
                        </div>
                        <div className="flex-1">
                          <p className="font-medium">{r.booster_name}</p>
                          <p className="text-xs text-muted-foreground">{r.reason}</p>
                        </div>
                        <Badge className={r.score >= 70 ? "bg-green-500/20 text-green-400" : r.score >= 40 ? "bg-yellow-500/20 text-yellow-400" : "bg-destructive/20 text-destructive"}>
                          {r.score}/100
                        </Badge>
                      </div>
                    ))}
                    {(matchResult.rankings || []).length === 0 && (
                      <p className="text-center text-sm text-muted-foreground py-4">لا يوجد معززين متاحين</p>
                    )}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Fraud Detection */}
          <Card className="border-border/50 bg-card/80">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldAlert className="h-5 w-5 text-destructive" />
                كشف الاحتيال
              </CardTitle>
              <CardDescription>فحص شامل للأنشطة المشبوهة</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Button onClick={runFraudScan} disabled={loadingFraud} className="w-full" variant="destructive">
                {loadingFraud ? <Loader2 className="h-4 w-4 animate-spin" /> : "🔍 بدء الفحص"}
              </Button>

              {fraudReport && (
                <div className="space-y-4">
                  {/* Risk Overview */}
                  <div className="rounded-lg bg-muted/50 p-4 text-center">
                    <Badge className={`text-lg px-4 py-1 ${riskColors[fraudReport.report?.risk_level] || ""}`}>
                      مستوى الخطر: {fraudReport.report?.risk_level?.toUpperCase()}
                    </Badge>
                    <p className="mt-2 text-2xl font-bold">{fraudReport.report?.risk_score}/100</p>
                    <p className="mt-1 text-sm text-muted-foreground">{fraudReport.report?.summary}</p>
                  </div>

                  {/* Stats */}
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { label: "المستخدمين", value: fraudReport.stats?.total_users },
                      { label: "الطلبات الأخيرة", value: fraudReport.stats?.recent_orders },
                      { label: "إكمال سريع", value: fraudReport.stats?.rapid_completions },
                      { label: "ضمان متنازع", value: fraudReport.stats?.disputed_escrows },
                    ].map((s) => (
                      <div key={s.label} className="rounded-lg border border-border/50 p-2 text-center">
                        <p className="text-lg font-bold">{s.value || 0}</p>
                        <p className="text-xs text-muted-foreground">{s.label}</p>
                      </div>
                    ))}
                  </div>

                  {/* Flags */}
                  {(fraudReport.report?.flags || []).length > 0 && (
                    <div className="space-y-2">
                      <h4 className="font-medium">🚩 التنبيهات</h4>
                      {fraudReport.report.flags.map((f: any, i: number) => {
                        const Icon = severityIcons[f.severity] || AlertTriangle;
                        return (
                          <div key={i} className="flex items-start gap-2 rounded-lg border border-border/50 p-3">
                            <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${f.severity === "high" ? "text-destructive" : f.severity === "medium" ? "text-yellow-400" : "text-green-400"}`} />
                            <div>
                              <p className="text-sm font-medium">{f.type}</p>
                              <p className="text-xs text-muted-foreground">{f.description}</p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Recommendations */}
                  {(fraudReport.report?.recommendations || []).length > 0 && (
                    <div className="space-y-2">
                      <h4 className="font-medium">💡 التوصيات</h4>
                      <ul className="space-y-1 text-sm text-muted-foreground">
                        {fraudReport.report.recommendations.map((r: string, i: number) => (
                          <li key={i} className="flex items-start gap-2">
                            <Trophy className="mt-0.5 h-3 w-3 shrink-0 text-primary" />
                            {r}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default AIEngine;
