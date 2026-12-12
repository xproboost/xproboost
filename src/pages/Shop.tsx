import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft, ArrowUpDown, CheckCircle2, Filter, Gamepad2, Loader2,
  RefreshCw, Search, ShoppingBag, Sparkles, Tag, X,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import GameImage from "@/components/GameImage";
import xproLogo from "@/assets/xpro-logo.png";
import CurrencyToggle from "@/components/CurrencyToggle";
import { useCurrency } from "@/hooks/useCurrency";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { buildShopCatalog, type ShopGame } from "@/lib/shopCatalog";

const categoryOptions = [
  { id: "all", label: "كل الخدمات" },
  { id: "rank_boost", label: "رفع الرتبة" },
  { id: "top_up", label: "الشحن" },
  { id: "farming", label: "فارمنج" },
  { id: "coaching", label: "التدريب" },
  { id: "trophy_push", label: "الكؤوس" },
];

const Shop = () => {
  const { format } = useCurrency();
  const [games, setGames] = useState<ShopGame[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [sort, setSort] = useState<"popular" | "price" | "name">("popular");

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setError("");
    const [gamesResult, servicesResult] = await Promise.all([
      supabase.from("games")
        .select("id, name, description, image_url, banner_url")
        .eq("is_active", true)
        .order("name"),
      supabase.from("services")
        .select("id, game_id, name, description, base_price, min_price, max_price, pricing_type, service_type")
        .eq("is_active", true)
        .order("sort_order"),
    ]);
    if (gamesResult.error || servicesResult.error) {
      setError("تعذر تحميل المتجر الآن. تحقق من الاتصال ثم أعد المحاولة.");
      setGames([]);
      setLoading(false);
      return;
    }
    setGames(buildShopCatalog(gamesResult.data || [], servicesResult.data || []));
    setLoading(false);
  }, []);

  useEffect(() => { void loadCatalog(); }, [loadCatalog]);

  const visibleGames = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();
    const filtered = games.filter((game) => {
      const matchesQuery = !normalized ||
        game.name.toLocaleLowerCase().includes(normalized) ||
        (game.description || "").toLocaleLowerCase().includes(normalized) ||
        game.services.some((service) =>
          service.name.toLocaleLowerCase().includes(normalized) ||
          (service.description || "").toLocaleLowerCase().includes(normalized)
        );
      const matchesCategory = category === "all" || game.serviceTypes.includes(category);
      return matchesQuery && matchesCategory;
    });
    return [...filtered].sort((a, b) => {
      if (sort === "name") return a.name.localeCompare(b.name, "ar");
      if (sort === "price") return (a.minPrice ?? Number.MAX_SAFE_INTEGER) - (b.minPrice ?? Number.MAX_SAFE_INTEGER);
      return b.serviceCount - a.serviceCount || a.name.localeCompare(b.name, "ar");
    });
  }, [games, query, category, sort]);

  const totalServices = games.reduce((total, game) => total + game.serviceCount, 0);

  return (
    <main dir="rtl" className="min-h-screen overflow-hidden bg-background text-foreground">
      <div className="pointer-events-none fixed inset-x-0 top-0 -z-0 h-[420px] bg-[radial-gradient(ellipse_at_top,hsl(var(--primary)/0.14),transparent_68%)]" />
      <header className="relative z-10 border-b border-border/60 bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Link to="/" className="flex items-center gap-3 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <img src={xproLogo} alt="XPRO BOOST" className="h-10 w-auto" />
          </Link>
          <div className="flex items-center gap-2">
            <CurrencyToggle />
            <Button asChild variant="outline" size="sm"><Link to="/">الرئيسية</Link></Button>
          </div>
        </div>
      </header>

      <section className="relative z-10 mx-auto max-w-7xl px-4 pb-10 pt-12 sm:px-6 sm:pt-16">
        <div className="grid items-end gap-6 md:grid-cols-[1fr_auto]">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1.5 text-xs font-bold text-primary">
              <Sparkles className="h-4 w-4" /> متجر XPRO BOOST
            </span>
            <h1 className="mt-5 text-4xl font-black leading-tight sm:text-5xl">اختار لعبتك. <span className="text-primary">وخلّي الباقي علينا.</span></h1>
            <p className="mt-4 max-w-2xl text-sm leading-8 text-muted-foreground sm:text-base">
              كتالوج مباشر للألعاب والخدمات النشطة. الأسعار والخدمات المعروضة تُقرأ من قاعدة بيانات المنصة، وتفاصيل الطلب تُستكمل في صفحة اللعبة.
            </p>
            <div className="mt-6 flex flex-wrap gap-3 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-2"><Gamepad2 className="h-4 w-4 text-primary" /> {games.length} لعبة نشطة بالخدمات</span>
              <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-2"><ShoppingBag className="h-4 w-4 text-primary" /> {totalServices} خدمة نشطة</span>
              <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-2"><CheckCircle2 className="h-4 w-4 text-emerald-500" /> كتالوج متصل مباشرة</span>
            </div>
          </div>
          <div className="hidden rounded-2xl border border-primary/20 bg-card/70 p-5 md:block">
            <p className="text-xs text-muted-foreground">طريقة التسوق</p>
            <p className="mt-2 text-lg font-bold">لعبة ← خدمة ← تفاصيل الطلب</p>
            <p className="mt-1 text-xs text-muted-foreground">بدون منتجات أو أسعار تجريبية.</p>
          </div>
        </div>

        <div className="mt-10 rounded-2xl border border-border bg-card/80 p-3 shadow-lg shadow-black/5 sm:p-4">
          <div className="flex flex-col gap-3 lg:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="ابحث عن لعبة أو خدمة..." className="h-11 pr-10" aria-label="ابحث عن لعبة أو خدمة" />
              {query && <button type="button" onClick={() => setQuery("")} aria-label="مسح البحث" className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"><X className="h-4 w-4" /></button>}
            </div>
            <div className="flex items-center gap-2">
              <ArrowUpDown className="h-4 w-4 text-muted-foreground" />
              <select aria-label="ترتيب الألعاب" value={sort} onChange={(event) => setSort(event.target.value as typeof sort)} className="h-11 min-w-36 rounded-lg border border-input bg-background px-3 text-sm">
                <option value="popular">الأكثر خدمات</option>
                <option value="price">الأقل سعرًا</option>
                <option value="name">الاسم</option>
              </select>
              <Button variant="outline" size="icon" onClick={() => void loadCatalog()} disabled={loading} aria-label="تحديث المتجر"><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /></Button>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2" aria-label="تصفية حسب نوع الخدمة">
            {categoryOptions.map((option) => (
              <button key={option.id} type="button" onClick={() => setCategory(option.id)} aria-pressed={category === option.id}
                className={`rounded-full border px-3 py-2 text-xs font-semibold transition ${category === option.id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground"}`}>
                {option.label}
              </button>
            ))}
          </div>
        </div>

        {!loading && !error && totalServices === 0 && (
          <div role="status" className="mt-6 rounded-2xl border border-amber-500/25 bg-amber-500/5 p-4 text-sm leading-7 text-amber-700 dark:text-amber-200">
            قاعدة بيانات بيئة المعاينة لا تحتوي حاليًا على خدمات نشطة. لم نضف منتجات أو أسعارًا تجريبية؛ ستظهر الخدمات تلقائيًا هنا عند تفعيلها من لوحة الإدارة.
          </div>
        )}

        {loading ? (
          <div className="flex min-h-64 items-center justify-center gap-3 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" /> جاري تحميل الألعاب والخدمات...</div>
        ) : error ? (
          <div role="alert" className="mt-8 rounded-2xl border border-destructive/30 bg-destructive/5 p-6 text-center">
            <p className="font-bold">{error}</p>
            <Button className="mt-4" onClick={() => void loadCatalog()}>إعادة المحاولة</Button>
          </div>
        ) : visibleGames.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-dashed border-border p-10 text-center">
            <Filter className="mx-auto h-8 w-8 text-muted-foreground" />
            <h2 className="mt-3 text-lg font-bold">لا توجد نتائج مطابقة</h2>
            <p className="mt-2 text-sm text-muted-foreground">جرّب تغيير البحث أو نوع الخدمة. الألعاب التي لا تحتوي على خدمات نشطة ستظل ظاهرة دون سعر أو زر طلب.</p>
            <Button variant="outline" className="mt-4" onClick={() => { setQuery(""); setCategory("all"); }}>مسح الفلاتر</Button>
          </div>
        ) : (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {visibleGames.map((game) => (
              <article key={game.id} className="group overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition duration-300 hover:-translate-y-1 hover:border-primary/40 hover:shadow-xl">
                <div className="relative">
                  <GameImage game={game.name} kind="banner" override={game.banner_url || game.image_url} className="h-48 w-full" />
                  <span className="absolute right-3 top-3 rounded-full border border-white/15 bg-black/65 px-3 py-1 text-[11px] font-bold text-white backdrop-blur">{game.serviceCount} خدمة</span>
                </div>
                <div className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0"><h2 className="truncate text-xl font-black">{game.name}</h2><p className="mt-2 line-clamp-2 min-h-10 text-xs leading-6 text-muted-foreground">{game.description || "اكتشف الخدمات المتاحة لهذه اللعبة."}</p></div>
                    <span className="rounded-xl bg-primary/10 p-2 text-primary"><Gamepad2 className="h-5 w-5" /></span>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {game.serviceTypes.slice(0, 3).map((type) => <span key={type} className="rounded-full bg-secondary px-2.5 py-1 text-[10px] text-secondary-foreground">{categoryOptions.find((item) => item.id === type)?.label || "خدمة متنوعة"}</span>)}
                  </div>
                  <div className="mt-5 flex items-center justify-between gap-3 border-t border-border pt-4">
                    <div><p className="text-[10px] text-muted-foreground">يبدأ من</p><p className="mt-1 font-black text-primary">{game.minPrice === null ? "السعر عند الطلب" : format(game.minPrice)}</p></div>
                    {game.serviceCount > 0 ? (
                      <Button asChild className="gap-2"><Link to={`/game/${game.id}`}>عرض الخدمات <ArrowLeft className="h-4 w-4" /></Link></Button>
                    ) : (
                      <Button variant="outline" disabled>لا توجد خدمات نشطة</Button>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
};

export default Shop;
