import { useState } from "react";
import { useNavigate, Link, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { resolveLoginDestination } from "@/lib/loginDestination";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/hooks/use-toast";
import { Loader2, ArrowRight, Gamepad2, User, Megaphone, type LucideIcon } from "lucide-react";
import { motion } from "framer-motion";
import xproLogo from "@/assets/xpro-logo.png";

type UserType = "client" | "booster" | "marketer";

const roleConfig: Record<UserType, { label: string; icon: LucideIcon; color: string }> = {
  client: { label: "عميل", icon: User, color: "border-blue-500/50 bg-blue-500/10 text-blue-400" },
  booster: { label: "معزز", icon: Gamepad2, color: "border-gaming-green/50 bg-gaming-green/10 text-gaming-green" },
  marketer: { label: "مسوّق", icon: Megaphone, color: "border-purple-500/50 bg-purple-500/10 text-purple-400" },
};

const Login = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<"login" | "register">("login");
  const [selectedType, setSelectedType] = useState<UserType>("client");
  const [searchParams] = useSearchParams();
  const refCode = searchParams.get("ref") || "";
  const nextParam = searchParams.get("next") || "";
  const safeNext = nextParam.startsWith("/") && !nextParam.startsWith("//") && !nextParam.startsWith("/login") ? nextParam : "";
  const navigate = useNavigate();

  const navigateByRole = (role: string) => {
    if (safeNext) {
      window.location.href = safeNext;
      return;
    }
    if (role === "client") navigate("/client");
    else if (role === "booster") navigate("/booster");
    else if (role === "marketer") navigate("/marketer");
    else if (role === "employee") navigate("/employee");
    else navigate("/dashboard");
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
      if (signInError) throw signInError;

      const { data: userResult, error: userError } = await supabase.auth.getUser();
      if (userError || !userResult.user) throw userError || new Error("تعذر التحقق من جلسة الدخول.");

      type AdminAccessRow = {
        access_level: "super_admin" | "limited_admin";
        permissions: Record<string, boolean> | null;
        is_active: boolean;
      };
      type AdminAccessReader = {
        from: (table: "admin_access") => {
          select: (columns: "access_level, permissions, is_active") => {
            eq: (column: "user_id", value: string) => {
              maybeSingle: () => Promise<{ data: AdminAccessRow | null; error: unknown | null }>;
            };
          };
        };
      };
      const adminAccessReader = supabase as unknown as AdminAccessReader;
      const [roleResult, adminAccessResult] = await Promise.all([
        supabase.from("user_roles").select("role").eq("user_id", userResult.user.id),
        adminAccessReader.from("admin_access")
          .select("access_level, permissions, is_active")
          .eq("user_id", userResult.user.id)
          .maybeSingle(),
      ]);
      if (adminAccessResult.error) throw adminAccessResult.error;
      const adminAccessRow = adminAccessResult.data;
      if (roleResult.error && adminAccessRow?.is_active !== true) throw roleResult.error;

      const destination = resolveLoginDestination(
        (roleResult.data || []).map((row) => row.role),
        adminAccessRow ? {
          accessLevel: adminAccessRow.access_level,
          permissions: adminAccessRow.permissions ?? {},
          isActive: adminAccessRow.is_active === true,
        } : null,
      );
      if (safeNext) window.location.href = safeNext;
      else navigate(destination);
    } catch (error: unknown) {
      toast({ title: "خطأ", description: error instanceof Error ? error.message : "حدث خطأ غير متوقع.", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: safeNext ? window.location.origin + safeNext : window.location.origin,
          data: { display_name: displayName, user_type: selectedType },
        },
      });
      if (error) throw error;

      const messages: Record<UserType, string> = {
        client: "تم إنشاء حساب العميل. يمكنك الآن طلب الخدمات ومتابعة طلباتك.",
        booster: "تم إنشاء حسابك الأساسي. صلاحية المعزز لا تُمنح تلقائيًا؛ يلزم تقديم طلب انضمام ومراجعته من الإدارة قبل تفعيلها.",
        marketer: "تم إنشاء حسابك الأساسي. صلاحية المسوّق ورابط الإحالة لا يتفعّلان إلا بعد اعتماد الإدارة.",
      };

      // The database deliberately grants only the least-privileged client role
      // on signup. Privileged roles must be granted by the reviewed application flow.
      toast({ title: "تم إنشاء الحساب!", description: messages[selectedType] });
      navigateByRole("client");
    } catch (error: unknown) {
      toast({ title: "خطأ", description: error instanceof Error ? error.message : "حدث خطأ غير متوقع.", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4 circuit-pattern relative overflow-hidden" dir="rtl">
      <div className="absolute top-1/4 left-1/4 h-96 w-96 rounded-full bg-primary/8 blur-[120px] animate-pulse-glow" />
      <div className="absolute bottom-1/4 right-1/4 h-64 w-64 rounded-full bg-primary/5 blur-[100px]" />
      <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-primary/40 to-transparent" />

      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5 }}
        className="relative z-10 w-full max-w-md"
      >
        <Card className="border-border/30 bg-card/80 backdrop-blur-xl glass-card">
          <CardHeader className="text-center pb-4">
            <Link to="/" className="inline-block mx-auto mb-4" aria-label="العودة إلى الصفحة الرئيسية لـ XproBOOST">
              <img src={xproLogo} alt="شعار منصة XproBOOST لتعزيز وشحن الألعاب" className="h-20 w-auto mx-auto drop-shadow-[0_0_20px_hsl(0_85%_50%/0.4)]" />
            </Link>
            <h1 className="font-display text-2xl font-bold tracking-wide text-foreground">
              تسجيل الدخول إلى XproBOOST
            </h1>
            <CardTitle className="sr-only">XproBOOST</CardTitle>
          </CardHeader>
          <CardContent>
            <Tabs value={mode} onValueChange={(v) => setMode(v as "login" | "register")} className="w-full">
              <TabsList className="grid w-full grid-cols-2 mb-4">
                <TabsTrigger value="login">تسجيل الدخول</TabsTrigger>
                <TabsTrigger value="register">حساب جديد</TabsTrigger>
              </TabsList>

              <TabsContent value="login">
                <form onSubmit={handleLogin} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="login-email">البريد الإلكتروني</Label>
                    <Input id="login-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email@example.com" required dir="ltr" className="bg-secondary/50 border-border/50 focus:border-primary/50" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="login-password">كلمة المرور</Label>
                    <Input id="login-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" required dir="ltr" className="bg-secondary/50 border-border/50 focus:border-primary/50" />
                  </div>
                  <Button type="submit" className="w-full glow-primary font-display text-base" disabled={loading}>
                    {loading && <Loader2 className="animate-spin ml-2" />}
                    تسجيل الدخول
                  </Button>
                </form>
              </TabsContent>

              <TabsContent value="register">
                <form onSubmit={handleRegister} className="space-y-4">
                  {/* User Type Selection */}
                  <div className="space-y-2">
                    <Label>نوع الحساب</Label>
                    <div className="grid grid-cols-3 gap-2">
                      {(Object.keys(roleConfig) as UserType[]).map((type) => {
                        const cfg = roleConfig[type];
                        const Icon = cfg.icon;
                        const isSelected = selectedType === type;
                        return (
                          <button
                            key={type}
                            type="button"
                            onClick={() => setSelectedType(type)}
                            className={`flex flex-col items-center gap-1 p-3 rounded-lg border-2 transition-all ${
                              isSelected
                                ? cfg.color + " border-current"
                                : "border-border/30 bg-secondary/30 text-muted-foreground hover:bg-secondary/50"
                            }`}
                          >
                            <Icon className="h-5 w-5" />
                            <span className="text-xs font-medium">{cfg.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="reg-name">الاسم</Label>
                    <Input id="reg-name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="اسمك" required className="bg-secondary/50 border-border/50 focus:border-primary/50" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="reg-email">البريد الإلكتروني</Label>
                    <Input id="reg-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email@example.com" required dir="ltr" className="bg-secondary/50 border-border/50 focus:border-primary/50" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="reg-password">كلمة المرور</Label>
                    <Input id="reg-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" required dir="ltr" className="bg-secondary/50 border-border/50 focus:border-primary/50" />
                  </div>

                  {refCode && (
                    <div className="text-xs text-muted-foreground bg-secondary/50 p-2 rounded-lg text-center">
                      🎁 كود الإحالة: <span className="text-primary font-mono">{refCode}</span>
                    </div>
                  )}

                  {selectedType === "booster" && (
                    <div className="text-xs text-muted-foreground bg-yellow-500/10 border border-yellow-500/20 p-2 rounded-lg">
                      ⚠️ كمعزز، ستحتاج لإكمال التحقق من الهوية (KYC) عبر بوت تلجرام قبل استلام الطلبات.
                    </div>
                  )}

                  <Button type="submit" className="w-full glow-primary font-display text-base" disabled={loading}>
                    {loading && <Loader2 className="animate-spin ml-2" />}
                    إنشاء حساب {roleConfig[selectedType].label}
                  </Button>
                </form>
              </TabsContent>
            </Tabs>

            <div className="mt-4 text-center">
              <Link to="/" className="text-sm text-muted-foreground hover:text-primary transition-colors inline-flex items-center gap-1">
                <ArrowRight className="h-3 w-3" />
                العودة للصفحة الرئيسية
              </Link>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
};

export default Login;
