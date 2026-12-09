import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Gamepad2, ArrowLeft, Search, Sparkles, X, Tag, ArrowDownUp, Zap } from "lucide-react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { getGameImage, getGameBanner, getGameBannerResponsive, getGameIconResponsive } from "@/lib/gameImages";
import { useCurrency } from "@/hooks/useCurrency";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

const fadeUp = {
  hidden: { opacity: 0, y: 24, scale: 0.97 },
  visible: (i: number) => ({
    opacity: 1, y: 0, scale: 1,
    transition: { delay: i * 0.05, duration: 0.45, ease: "easeOut" as const },
  }),
};

interface GameWithServices {
  id: string;
  name: string;
  serviceCount: number;
  minPrice: number;
  serviceTypes: string[];
  hasManyServices: boolean;
  isNew: boolean;
}

const serviceTypeLabels: Record<string, string> = {
  rank_boost: "رفع رتبة", trophy_push: "كؤوس", farming: "فارمنج",
  coaching: "تدريب", top_up: "شحن", level_boost: "رفع مستوى",
  win_boost: "فوز", prestige: "برستيج", challenge: "تحديات",
  placement: "تصنيف", event: "أحداث",
};

type FilterKey = "all" | "multi_service" | "rank_boost" | "top_up" | "farming" | "coaching";

const filters: { key: FilterKey; label: string; icon?: React.ReactNode }[] = [
  { key: "all", label: "كل الألعاب" },
  { key: "multi_service", label: "خدمات متنوعة", icon: <Sparkles className="h-3 w-3" /> },
  { key: "rank_boost", label: "رفع رتبة" },
  { key: "top_up", label: "شحن" },
  { key: "farming", label: "فارمنج" },
  { key: "coaching", label: "تدريب" },
];

interface GamesShowcaseProps {
  gameNames: string[];
  onScrollToOrder: () => void;
}

const GamesShowcase = ({ gameNames, onScrollToOrder }: GamesShowcaseProps) => {
  const { format } = useCurrency();
  const [gamesData, setGamesData] = useState<GameWithServices[]>([]);
  const [query, setQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<FilterKey>("all");
  const [sortKey, setSortKey] = useState<"service_count" | "price_asc" | "price_desc" | "name" | "newest">("service_count");
  const [priceRange, setPriceRange] = useState<[number, number]>([0, 0]);
  const [priceBounds, setPriceBounds] = useState<[number, number]>([0, 0]);

  useEffect(() => {
    const fetchGamesWithServices = async () => {
      const { data: games } = await supabase.from("games").select("id, name, created_at").eq("is_active", true).order("name");
      if (!games || games.length === 0) return;

      const { data: services } = await supabase.from("services").select("game_id, base_price, service_type").eq("is_active", true);

      const result = games.map((g) => {
        const gameSvcs = (services || []).filter(s => s.game_id === g.id);
        const types = [...new Set(gameSvcs.map(s => s.service_type))];
        const prices = gameSvcs.map(s => s.base_price).filter(p => p > 0);
        const ageDays = (Date.now() - new Date(g.created_at).getTime()) / (1000 * 60 * 60 * 24);
        return {
          id: g.id, name: g.name,
          serviceCount: gameSvcs.length,
          minPrice: prices.length > 0 ? Math.min(...prices) : 0,
          serviceTypes: types.slice(0, 3),
          hasManyServices: gameSvcs.length >= 3,
          isNew: ageDays < 30,
        };
      });
      setGamesData(result);
      const allPrices = result.map(r => r.minPrice).filter(p => p > 0);
      if (allPrices.length > 0) {
        const lo = Math.floor(Math.min(...allPrices));
        const hi = Math.ceil(Math.max(...allPrices));
        setPriceBounds([lo, hi]);
        setPriceRange([lo, hi]);
      }
    };
    fetchGamesWithServices();
  }, [gameNames]);

  const filteredGames = useMemo(() => {
    let g = gamesData;
    if (query.trim()) {
      const q = query.toLowerCase();
      g = g.filter(x => x.name.toLowerCase().includes(q));
    }
    if (activeFilter === "multi_service") g = g.filter(x => x.hasManyServices);
    else if (activeFilter !== "all") g = g.filter(x => x.serviceTypes.includes(activeFilter));
    if (priceBounds[1] > 0) {
      g = g.filter(x => x.minPrice === 0 || (x.minPrice >= priceRange[0] && x.minPrice <= priceRange[1]));
    }
    const sorted = [...g];
    switch (sortKey) {
      case "price_asc":
        sorted.sort((a, b) => (a.minPrice || Infinity) - (b.minPrice || Infinity)); break;
      case "price_desc":
        sorted.sort((a, b) => (b.minPrice || 0) - (a.minPrice || 0)); break;
      case "name":
        sorted.sort((a, b) => a.name.localeCompare(b.name, "ar")); break;
      case "newest":
        sorted.sort((a, b) => (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0)); break;
      case "service_count":
      default:
        sorted.sort((a, b) => b.serviceCount - a.serviceCount);
    }
    return sorted;
  }, [gamesData, query, activeFilter, sortKey, priceRange, priceBounds]);

  if (gamesData.length === 0) return null;

  return (
    <section id="games-showcase" className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-20">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="text-center mb-8">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-bold mb-3">
          <Sparkles className="h-3 w-3" /> {gamesData.length} لعبة متاحة
        </div>
        <h2 className="font-display text-3xl sm:text-4xl md:text-5xl font-bold mb-3">
          الألعاب <span className="text-primary text-glow">المدعومة</span>
        </h2>
        <p className="text-muted-foreground text-sm sm:text-base max-w-xl mx-auto">
          اختر لعبتك واستعرض الخدمات والأسعار — ابدأ الطلب فوراً
        </p>
      </motion.div>

      {/* Search + filters */}
      <div className="mb-8 space-y-3">
        <div className="relative max-w-md mx-auto">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="ابحث عن لعبة..."
            aria-label="ابحث عن لعبة"
            className="pr-9 pl-9 h-11 bg-card/60 backdrop-blur-sm border-border/40"
          />
          {query && (
            <button aria-label="مسح البحث" onClick={() => setQuery("")} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2">
          {filters.map(f => (
            <button
              key={f.key}
              onClick={() => setActiveFilter(f.key)}
              aria-pressed={activeFilter === f.key}
              className={cn(
                "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all border",
                activeFilter === f.key
                  ? "bg-primary text-primary-foreground border-primary shadow-[0_0_20px_hsl(var(--primary)/0.35)]"
                  : "bg-card/60 text-muted-foreground border-border/40 hover:border-primary/40 hover:text-foreground"
              )}
            >
              {f.icon} {f.label}
            </button>
          ))}
        </div>

        {/* Sort + price range */}
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-center max-w-2xl mx-auto">
          <DropdownMenu>
            <DropdownMenuTrigger className="inline-flex items-center justify-center gap-1.5 px-3 h-9 rounded-lg bg-card/60 border border-border/40 text-xs font-bold hover:border-primary/40 transition shrink-0">
              <ArrowDownUp className="h-3.5 w-3.5" />
              {{
                service_count: "الأكثر تنوعاً في الخدمات",
                price_asc: "السعر: الأقل أولاً",
                price_desc: "السعر: الأعلى أولاً",
                name: "الاسم (أ-ي)",
                newest: "الأحدث",
              }[sortKey]}
            </DropdownMenuTrigger>
            <DropdownMenuContent align="center">
              <DropdownMenuItem onClick={() => setSortKey("service_count")}>الأكثر تنوعاً في الخدمات</DropdownMenuItem>
              <DropdownMenuItem onClick={() => setSortKey("price_asc")}>السعر: الأقل أولاً</DropdownMenuItem>
              <DropdownMenuItem onClick={() => setSortKey("price_desc")}>السعر: الأعلى أولاً</DropdownMenuItem>
              <DropdownMenuItem onClick={() => setSortKey("name")}>الاسم (أ-ي)</DropdownMenuItem>
              <DropdownMenuItem onClick={() => setSortKey("newest")}>الأحدث</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {priceBounds[1] > priceBounds[0] && (
            <div className="flex-1 flex items-center gap-3 px-3 h-9 rounded-lg bg-card/60 border border-border/40">
              <span className="text-[11px] font-bold text-muted-foreground shrink-0">السعر</span>
              <Slider
                min={priceBounds[0]}
                max={priceBounds[1]}
                step={1}
                value={priceRange}
                onValueChange={(v) => setPriceRange([v[0], v[1]] as [number, number])}
                className="flex-1"
              />
              <span className="text-[11px] font-bold text-primary shrink-0 tabular-nums">
                {format(priceRange[0])} – {format(priceRange[1])}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Grid */}
      <AnimatePresence mode="popLayout">
        {filteredGames.length === 0 ? (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="text-center py-16 glass-card rounded-2xl">
            <Search className="h-10 w-10 text-muted-foreground/30 mx-auto mb-3" />
            <p className="text-muted-foreground">لا توجد نتائج مطابقة</p>
          </motion.div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 lg:gap-6 items-stretch">
            {filteredGames.map((game, i) => {
              const banner = getGameBanner(game.name);
              const logo = getGameImage(game.name);
              const bannerR = getGameBannerResponsive(game.name);
              const isFeatured = i === 0;
              return (
                <motion.div
                  key={game.id}
                  custom={i}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true, margin: "-50px" }}
                  variants={fadeUp}
                  whileHover={{ y: -8, rotateX: 2, rotateY: -2, scale: 1.012 }}
                  whileTap={{ scale: 0.985 }}
                  layout
                  className={cn(
                    "group relative h-full [perspective:1200px]",
                    isFeatured ? "lg:col-span-2 lg:row-span-2" : i % 2 === 0 ? "lg:mt-7" : "lg:-mt-1"
                  )}
                >
                  {/* Outer neon glow ring on hover */}
                  <div className="absolute -inset-px rounded-2xl bg-gradient-to-br from-primary/40 via-primary/0 to-primary/40 opacity-35 sm:opacity-0 group-hover:opacity-100 blur-md transition-opacity duration-500 pointer-events-none" />

                  <div className={cn(
                    "relative h-full rounded-2xl overflow-hidden border border-primary/30 bg-card flex flex-col [transform-style:preserve-3d] [transform:rotateX(1.5deg)_rotateY(-1.5deg)_translateY(-2px)] sm:[transform:rotateX(0deg)_rotateY(0deg)] group-hover:[transform:rotateX(3deg)_rotateY(-3deg)_translateY(-7px)] transition-[transform,border-color,box-shadow] duration-500 hover:border-primary/60 shadow-[0_12px_38px_hsl(var(--primary)/0.12)] hover:shadow-[0_18px_65px_hsl(var(--primary)/0.28)]",
                    isFeatured && "lg:flex-row lg:min-h-[440px] lg:border-primary/50 lg:shadow-[0_24px_80px_hsl(var(--primary)/0.16)]"
                  )}>
                    {/* 3D ambient light */}
                    <div aria-hidden="true" className="pointer-events-none absolute -inset-10 z-20 opacity-35 sm:opacity-0 group-hover:opacity-100 transition-opacity duration-500 bg-[radial-gradient(ellipse_at_50%_0%,hsl(var(--primary)/0.22),transparent_62%)]" />
                    {/* Cinematic banner — clickable area */}
                    <Link to={`/game/${game.id}`} className={cn(
                      "relative aspect-[16/10] overflow-hidden bg-gradient-to-b from-primary/10 to-background block [transform-style:preserve-3d]",
                      isFeatured && "lg:aspect-auto lg:w-[58%] lg:min-h-[440px] lg:shrink-0"
                    )}>
                      {banner ? (
                        <img
                          src={bannerR?.src || banner}
                          srcSet={bannerR?.srcSet}
                          sizes={bannerR?.sizes || "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"}
                          alt={game.name}
                          className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                          loading="lazy"
                          decoding="async"
                          width={1280}
                          height={720}
                        />
                      ) : (
                        <div className="absolute inset-0 flex items-center justify-center">
                          <Gamepad2 className="h-16 w-16 text-primary/30" />
                        </div>
                      )}

                      {/* Cinematic overlays */}
                      <div className="absolute inset-0 bg-gradient-to-t from-card via-card/60 to-transparent" />
                      <div className="absolute inset-0 bg-gradient-to-br from-transparent via-transparent to-primary/25 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                      {/* Subtle scanline texture */}
                      <div className="absolute inset-0 opacity-[0.06] mix-blend-overlay pointer-events-none" style={{ backgroundImage: "repeating-linear-gradient(0deg, transparent 0 2px, #fff 2px 3px)" }} />

                      {/* Top badges */}
                      <div className="absolute top-3 right-3 flex flex-col gap-1.5 items-end z-10">
                        {isFeatured && (
                          <span className="inline-flex items-center gap-1 bg-primary text-primary-foreground text-[10px] sm:text-xs font-extrabold px-3 py-1 rounded-full shadow-lg shadow-primary/40">
                            <Sparkles className="h-3 w-3" /> لعبة مميزة
                          </span>
                        )}
                        {game.hasManyServices && (
                          <span className="inline-flex items-center gap-1 bg-primary text-primary-foreground text-[10px] font-bold px-2 py-0.5 rounded-full shadow-lg shadow-primary/40">
                            <Sparkles className="h-3 w-3" /> خدمات متعددة
                          </span>
                        )}
                        {game.isNew && (
                          <span className="inline-flex items-center gap-1 bg-emerald-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow-lg">
                            <Sparkles className="h-3 w-3" /> جديد
                          </span>
                        )}
                      </div>

                      {game.minPrice > 0 && (
                        <div className="absolute top-3 left-3 z-10 bg-background/85 backdrop-blur-md text-foreground text-xs font-bold px-2.5 py-1 rounded-lg border border-primary/30 shadow-lg">
                          <span className="text-muted-foreground text-[10px]">يبدأ من</span>{" "}
                          <span className="text-primary text-glow">{format(game.minPrice)}</span>
                        </div>
                      )}

                      {/* Title block */}
                      <div className={cn(
                        "absolute bottom-0 inset-x-0 p-4 z-10 [transform:translateZ(34px)]",
                        isFeatured && "sm:p-6 lg:p-8"
                      )}>
                        <div className="flex items-end gap-3">
                          {logo && (() => {
                            const iconR = getGameIconResponsive(game.name);
                            return (
                              <div className="shrink-0 h-14 w-14 rounded-xl bg-card/90 backdrop-blur-md border border-primary/30 p-1.5 shadow-[0_14px_30px_hsl(0_0%_0%/0.45)] group-hover:border-primary/70 group-hover:scale-110 transition-all duration-500 [transform:translateZ(48px)]">
                                <img
                                  src={iconR?.src || logo}
                                  srcSet={iconR?.srcSet}
                                  sizes="56px"
                                  alt=""
                                  className="h-full w-full object-contain"
                                  loading="lazy"
                                  decoding="async"
                                />
                              </div>
                            );
                          })()}
                          <div className="flex-1 min-w-0">
                            <h3 className="font-display font-bold text-foreground text-base sm:text-lg leading-tight truncate drop-shadow-lg">
                              {game.name}
                            </h3>
                            <div className="flex items-center gap-2 mt-1 text-[11px] sm:text-xs text-muted-foreground">
                              {game.serviceCount > 0 && <span>{game.serviceCount} خدمة متاحة</span>}
                              {isFeatured && <span className="text-primary font-semibold">• استكشف خدمات اللعبة</span>}
                            </div>
                          </div>
                        </div>
                      </div>
                    </Link>

                    {/* Footer: tags + dual CTA — fills remaining height */}
                    <div className={cn(
                      "p-4 border-t border-border/30 bg-card/60 backdrop-blur-sm flex flex-col gap-3 flex-1",
                      isFeatured && "lg:justify-center lg:p-7 lg:border-t-0 lg:border-r lg:border-border/30"
                    )}>
                      {game.serviceTypes.length > 0 ? (
                        <div className="flex flex-wrap items-center gap-1.5 min-h-[24px]">
                          {game.serviceTypes.map(type => (
                            <span key={type} className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 font-medium">
                              <Tag className="h-2.5 w-2.5" /> {serviceTypeLabels[type] || type}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <div className="min-h-[24px]" />
                      )}

                      <div className={cn("grid grid-cols-2 gap-2 mt-auto", isFeatured && "lg:mt-5")}>
                        <Link
                          to={`/game/${game.id}`}
                          className="inline-flex items-center justify-center gap-1.5 h-10 rounded-lg border border-border/50 bg-background/50 hover:border-primary/60 hover:text-primary text-xs font-bold transition-all"
                        >
                          الخدمات
                          <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
                        </Link>
                        <button
                          onClick={onScrollToOrder}
                          className="inline-flex items-center justify-center gap-1.5 h-10 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-bold transition-all shadow-[0_4px_20px_hsl(var(--primary)/0.35)] hover:shadow-[0_6px_28px_hsl(var(--primary)/0.55)]"
                        >
                          <Zap className="h-3.5 w-3.5" /> اطلب الآن
                        </button>
                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>

        )}
      </AnimatePresence>
    </section>
  );
};

export default GamesShowcase;
