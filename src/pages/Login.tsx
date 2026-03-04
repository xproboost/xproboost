import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/hooks/use-toast";
import { Loader2, ArrowRight } from "lucide-react";
import { motion } from "framer-motion";
import xproLogo from "@/assets/xpro-logo.png";

const Login = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<"login" | "register">("login");
  const navigate = useNavigate();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      // Role-based redirect handled by AuthContext + ProtectedRoute
      const { data: roleData } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", (await supabase.auth.getUser()).data.user?.id ?? "")
        .single();
      
      if (roleData?.role === "client") {
        navigate("/client");
      } else if (roleData?.role === "booster") {
        navigate("/booster");
      } else {
        navigate("/dashboard");
      }
    } catch (error: any) {
      toast({ title: "خطأ", description: error.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data: signUpData, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: window.location.origin,
          data: { display_name: displayName },
        },
      });
      if (error) throw error;

      // Assign client role
      if (signUpData.user) {
        await supabase.from("user_roles").insert({
          user_id: signUpData.user.id,
          role: "client" as any,
        });
      }

      toast({ title: "تم إنشاء الحساب!", description: "مرحباً بك في XproBOOST" });
      navigate("/client");
    } catch (error: any) {
      toast({ title: "خطأ", description: error.message, variant: "destructive" });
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
            <Link to="/" className="inline-block mx-auto mb-4">
              <img src={xproLogo} alt="XproBOOST" className="h-20 w-auto mx-auto drop-shadow-[0_0_20px_hsl(0_85%_50%/0.4)]" />
            </Link>
            <CardTitle className="font-display text-2xl font-bold tracking-wide text-foreground">
              XproBOOST
            </CardTitle>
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
                  <Button type="submit" className="w-full glow-primary font-display text-base" disabled={loading}>
                    {loading && <Loader2 className="animate-spin ml-2" />}
                    إنشاء حساب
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
