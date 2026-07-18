import { useEffect, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, ShieldCheck } from "lucide-react";
import xproLogo from "@/assets/xpro-logo.png";

// Local typed wrapper for beta supabase.auth.oauth namespace
type OAuthApi = {
  getAuthorizationDetails: (id: string) => Promise<{ data: any; error: any }>;
  approveAuthorization: (id: string) => Promise<{ data: any; error: any }>;
  denyAuthorization: (id: string) => Promise<{ data: any; error: any }>;
};
const oauthApi = (supabase.auth as unknown as { oauth: OAuthApi }).oauth;

export default function OAuthConsent() {
  const [params] = useSearchParams();
  const authorizationId = params.get("authorization_id") ?? "";
  const [details, setDetails] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!authorizationId) {
        setError("Missing authorization_id");
        return;
      }
      const { data: sess } = await supabase.auth.getSession();
      if (!sess.session) {
        const next = window.location.pathname + window.location.search;
        window.location.href = "/login?next=" + encodeURIComponent(next);
        return;
      }
      try {
        const { data, error } = await oauthApi.getAuthorizationDetails(authorizationId);
        if (!active) return;
        if (error) {
          setError(error.message);
          return;
        }
        const immediate = data?.redirect_url ?? data?.redirect_to;
        if (immediate && !data?.client) {
          window.location.href = immediate;
          return;
        }
        setDetails(data);
      } catch (e: any) {
        setError(e?.message ?? "Failed to load authorization");
      }
    })();
    return () => {
      active = false;
    };
  }, [authorizationId]);

  async function decide(approve: boolean) {
    setBusy(true);
    try {
      const { data, error } = approve
        ? await oauthApi.approveAuthorization(authorizationId)
        : await oauthApi.denyAuthorization(authorizationId);
      if (error) {
        setError(error.message);
        setBusy(false);
        return;
      }
      const target = data?.redirect_url ?? data?.redirect_to;
      if (!target) {
        setError("No redirect returned by the authorization server.");
        setBusy(false);
        return;
      }
      window.location.href = target;
    } catch (e: any) {
      setError(e?.message ?? "Approve/deny failed");
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4" dir="rtl">
      <Card className="w-full max-w-md border-border/40 bg-card/80 backdrop-blur-xl">
        <CardHeader className="text-center">
          <img src={xproLogo} alt="XproBOOST" className="h-16 w-auto mx-auto mb-2" />
          <CardTitle className="flex items-center justify-center gap-2 text-xl">
            <ShieldCheck className="h-5 w-5 text-primary" />
            طلب ربط تطبيق
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-center">
          {error && (
            <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
              {error}
              <div className="mt-3">
                <Link to="/" className="underline">العودة للصفحة الرئيسية</Link>
              </div>
            </div>
          )}
          {!error && !details && (
            <div className="flex flex-col items-center gap-2 py-6 text-muted-foreground">
              <Loader2 className="h-6 w-6 animate-spin" />
              جاري تحميل تفاصيل الطلب…
            </div>
          )}
          {!error && details && (
            <>
              <p className="text-base">
                يطلب{" "}
                <span className="font-bold text-primary">
                  {details.client?.name ?? details.client?.client_name ?? "تطبيق خارجي"}
                </span>{" "}
                الاتصال بحساب XproBOOST الخاص بك.
              </p>
              <p className="text-sm text-muted-foreground">
                سيتمكن هذا التطبيق من استدعاء الأدوات المتاحة نيابةً عنك.
                لن يتم تجاوز صلاحيات حسابك أو سياسات الحماية.
              </p>
              <div className="flex gap-2 pt-2">
                <Button
                  variant="outline"
                  className="flex-1"
                  disabled={busy}
                  onClick={() => decide(false)}
                >
                  رفض
                </Button>
                <Button
                  className="flex-1 glow-primary"
                  disabled={busy}
                  onClick={() => decide(true)}
                >
                  {busy && <Loader2 className="h-4 w-4 animate-spin ml-2" />}
                  السماح
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
