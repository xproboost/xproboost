import { useState } from "react";
import {
  ArrowLeft, ArrowRight, CheckCircle2, ChevronLeft, CircleHelp,
  Gamepad2, Home, MessageCircle, Monitor, PackageCheck, Send, ShieldCheck,
  ShoppingBag, Smartphone, Sparkles, UserRound, Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import GameImage from "@/components/GameImage";
import {
  createInitialBotPreviewState,
  getBotPreviewScreen,
  previewGames,
  reduceBotPreview,
  type BotPreviewAction,
  type BotPreviewState,
} from "@/lib/experiencePreview";

type PreviewMode = "website" | "telegram" | "discord";

const modes: { id: PreviewMode; label: string; icon: typeof Monitor; hint: string }[] = [
  { id: "website", label: "الموقع", icon: Monitor, hint: "تجربة العميل على الموقع" },
  { id: "telegram", label: "Telegram", icon: Send, hint: "قوائم وأزرار البوت" },
  { id: "discord", label: "Discord", icon: MessageCircle, hint: "أوامر وتفاعلات السيرفر" },
];

const PreviewNotice = () => (
  <div className="flex items-start gap-3 rounded-2xl border border-amber-400/25 bg-amber-400/[0.07] p-4 text-right">
    <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
    <div>
      <p className="text-sm font-bold text-amber-100">وضع معاينة تجريبي فقط</p>
      <p className="mt-1 text-xs leading-6 text-amber-100/65">
        البيانات محلية وغير متصلة بقاعدة البيانات. لن يتم إرسال طلبات أو رسائل أو تنفيذ مدفوعات حقيقية.
      </p>
    </div>
  </div>
);

function WebsitePreview() {
  const [selectedGameId, setSelectedGameId] = useState<string | null>(null);
  const [selectedServiceId, setSelectedServiceId] = useState<string | null>(null);
  const [playerTag, setPlayerTag] = useState("");
  const [notes, setNotes] = useState("");
  const [draftCreated, setDraftCreated] = useState(false);

  const selectedGame = previewGames.find((game) => game.id === selectedGameId) ?? null;
  const selectedService = selectedGame?.services.find((service) => service.id === selectedServiceId) ?? null;

  const reset = () => {
    setSelectedGameId(null);
    setSelectedServiceId(null);
    setPlayerTag("");
    setNotes("");
    setDraftCreated(false);
  };

  return (
    <div id="preview-top" className="overflow-hidden rounded-[28px] border border-white/10 bg-[#090b12] shadow-2xl">
      <div className="flex items-center justify-between border-b border-white/10 bg-[#10131d] px-5 py-4">
        <div className="flex items-center gap-3" dir="ltr">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-red-500 to-rose-800 font-black text-white shadow-lg shadow-red-950/50">X</div>
          <div className="text-left">
            <p className="font-black tracking-[0.12em] text-white">XPRO <span className="text-red-400">BOOST</span></p>
            <p className="text-[10px] tracking-[0.22em] text-white/35">LEVEL UP YOUR GAME</p>
          </div>
        </div>
        <nav aria-label="التنقل داخل المعاينة" className="hidden items-center gap-5 text-xs text-white/55 sm:flex" dir="rtl">
          <a href="#preview-top" className="transition hover:text-white">الرئيسية</a>
          <a href="#preview-catalog" className="transition hover:text-white">الألعاب</a>
          <a href="#preview-services" className="transition hover:text-white">الخدمات</a>
          <a href="#preview-steps" className="transition hover:text-white">كيف نعمل</a>
        </nav>
        <span className="rounded-full border border-red-400/25 bg-red-400/10 px-3 py-1.5 text-[10px] font-bold text-red-200">PREVIEW</span>
      </div>

      <div className="relative overflow-hidden px-5 py-10 sm:px-9 sm:py-14">
        <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-red-600/15 blur-[100px]" />
        <div className="pointer-events-none absolute -bottom-24 -left-20 h-72 w-72 rounded-full bg-indigo-600/10 blur-[100px]" />
        <div className="relative grid items-center gap-9 lg:grid-cols-[1.05fr_.95fr]">
          <div dir="rtl" className="text-right">
            <span className="inline-flex items-center gap-2 rounded-full border border-red-400/25 bg-red-400/10 px-3 py-2 text-xs font-bold text-red-200">
              <Sparkles className="h-4 w-4" /> تجربة ألعاب بمستوى مختلف
            </span>
            <h2 className="mt-6 text-4xl font-black leading-[1.25] text-white sm:text-5xl">
              لعبتك تستحق
              <span className="block bg-gradient-to-l from-red-400 to-orange-300 bg-clip-text text-transparent">أفضل أداء.</span>
            </h2>
            <p className="mt-5 max-w-xl text-sm leading-8 text-white/55 sm:text-base">
              تصفّح الخدمات، اختار اللعبة، وراجع تفاصيل طلبك في خطوات واضحة. دي معاينة لشكل الرحلة قبل توصيل الكتالوج الحقيقي.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <a href="#preview-catalog" className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-red-500">
                استكشف الألعاب <ArrowLeft className="h-4 w-4" />
              </a>
              <span className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-5 py-3 text-sm text-white/70">
                <ShieldCheck className="h-4 w-4 text-emerald-300" /> خطوات واضحة وآمنة
              </span>
            </div>
            <div id="preview-steps" className="mt-8 grid max-w-lg grid-cols-3 gap-3">
              {[["01", "اختار لعبتك"], ["02", "حدد الخدمة"], ["03", "راجع طلبك"]].map(([number, label]) => (
                <div key={number} className="rounded-xl border border-white/10 bg-white/[0.035] p-3">
                  <p className="text-lg font-black text-red-300">{number}</p>
                  <p className="mt-1 text-[11px] text-white/55">{label}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="relative mx-auto w-full max-w-md">
            <div className="absolute inset-5 rounded-full bg-red-600/15 blur-3xl" />
            <div className="relative rounded-[26px] border border-white/10 bg-gradient-to-br from-[#1b1d29] to-[#0c0e16] p-4 shadow-2xl">
              <div className="mb-4 flex items-center justify-between" dir="rtl">
                <span className="text-xs font-bold text-white/75">اختيارات اللاعبين</span>
                <span className="rounded-full bg-emerald-400/10 px-2.5 py-1 text-[10px] text-emerald-300">معاينة</span>
              </div>
              {previewGames.slice(0, 2).map((game) => (
                <button
                  key={game.id}
                  type="button"
                  onClick={() => { setSelectedGameId(game.id); setSelectedServiceId(null); setDraftCreated(false); }}
                  className={`mb-3 flex w-full items-center gap-4 rounded-2xl border p-4 text-right transition ${selectedGameId === game.id ? "border-red-400/60 bg-red-500/10" : "border-white/10 bg-white/[0.035] hover:border-white/25"}`}
                  dir="rtl"
                >
                  <span className={`flex h-14 w-14 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br ${game.accent}`}><GameImage game={game.name} kind="icon" className="h-full w-full p-1" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-black text-white">{game.name}</span>
                    <span className="mt-1 block text-xs text-white/45">{game.subtitle}</span>
                  </span>
                  <ChevronLeft className="h-5 w-5 text-white/35" />
                </button>
              ))}
              <div className="rounded-xl border border-dashed border-white/15 p-4 text-center text-xs leading-6 text-white/40">
                اختر لعبة من القائمة الكاملة بالأسفل لعرض خدماتها التجريبية.
              </div>
            </div>
          </div>
        </div>
      </div>

      <div id="preview-catalog" className="border-t border-white/10 bg-[#0d1018] px-5 py-8 sm:px-9 sm:py-10">
        <div className="mb-6 flex items-end justify-between gap-3" dir="rtl">
          <div className="text-right">
            <p className="text-xs font-bold tracking-[0.18em] text-red-300">GAME CATALOG</p>
            <h3 className="mt-2 text-2xl font-black text-white">اختار لعبتك</h3>
          </div>
          {selectedGame && <button type="button" onClick={reset} className="text-xs text-white/50 underline underline-offset-4 hover:text-white">إعادة الاختيار</button>}
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {previewGames.map((game) => (
            <button
              key={game.id}
              type="button"
              onClick={() => { setSelectedGameId(game.id); setSelectedServiceId(null); setDraftCreated(false); }}
              className={`rounded-2xl border p-4 text-right transition hover:-translate-y-0.5 ${selectedGameId === game.id ? "border-red-400/60 bg-red-500/10" : "border-white/10 bg-white/[0.035] hover:border-white/25"}`}
              dir="rtl"
            >
              <GameImage game={game.name} kind="banner" className="mb-4 h-32 w-full rounded-xl border border-white/10" />
              <span className="block font-black text-white">{game.name}</span>
              <span className="mt-1 block text-xs text-white/45">{game.subtitle}</span>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-red-300">عرض الخدمات <ArrowLeft className="h-3 w-3" /></span>
            </button>
          ))}
        </div>

        {selectedGame && (
          <div id="preview-services" className="mt-7 rounded-2xl border border-white/10 bg-white/[0.035] p-5" dir="rtl">
            <div className="mb-4 flex items-center gap-3">
              <span className="text-2xl">{selectedGame.emoji}</span>
              <div><h4 className="font-black text-white">خدمات {selectedGame.name}</h4><p className="text-xs text-white/45">اختيارات تجريبية للمراجعة فقط</p></div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {selectedGame.services.map((service) => (
                <button
                  key={service.id}
                  type="button"
                  onClick={() => { setSelectedServiceId(service.id); setDraftCreated(false); }}
                  className={`rounded-xl border p-4 text-right transition ${selectedServiceId === service.id ? "border-red-400/60 bg-red-500/10" : "border-white/10 bg-[#090b12] hover:border-white/25"}`}
                >
                  <span className="font-bold text-white">{service.name}</span>
                  <span className="mt-2 block text-xs leading-6 text-white/50">{service.description}</span>
                  <span className="mt-3 block text-[11px] font-bold text-amber-200/80">السعر ومدة التنفيذ: بانتظار اعتماد الكتالوج</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {selectedService && selectedGame && (
          <form
            onSubmit={(event) => { event.preventDefault(); setDraftCreated(true); }}
            className="mt-5 rounded-2xl border border-red-400/25 bg-red-500/[0.06] p-5"
            dir="rtl"
          >
            <div className="mb-4 flex items-center gap-2"><ShoppingBag className="h-5 w-5 text-red-300" /><h4 className="font-black text-white">تفاصيل معاينة الطلب</h4></div>
            <p className="mb-4 text-xs leading-6 text-white/55">{selectedGame.name} · {selectedService.name} — {selectedService.deliveryLabel}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-xs text-white/65">اسم اللاعب / المعرف
                <Input value={playerTag} onChange={(event) => setPlayerTag(event.target.value)} required minLength={2} maxLength={80} placeholder="اكتب اسم اللاعب التجريبي" className="mt-2 border-white/10 bg-black/30 text-white" />
              </label>
              <label className="text-xs text-white/65">ملاحظات اختيارية
                <Input value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={180} placeholder="أي تفاصيل إضافية" className="mt-2 border-white/10 bg-black/30 text-white" />
              </label>
            </div>
            <div className="mt-4 flex flex-wrap gap-3">
              <Button type="submit" disabled={playerTag.trim().length < 2} className="bg-red-600 text-white hover:bg-red-500">إنشاء معاينة الطلب <ArrowLeft className="mr-2 h-4 w-4" /></Button>
              <Button type="button" variant="outline" onClick={() => setSelectedServiceId(null)} className="border-white/15 text-white hover:bg-white/10">رجوع للخدمات</Button>
            </div>
            {draftCreated && (
              <div className="mt-4 rounded-xl border border-emerald-400/25 bg-emerald-400/[0.07] p-4 text-sm text-emerald-100">
                <p className="flex items-center gap-2 font-bold"><CheckCircle2 className="h-4 w-4" /> تم إنشاء معاينة محلية فقط</p>
                <p className="mt-2 text-xs leading-6 text-emerald-100/70">اللعبة: {selectedGame.name} · الخدمة: {selectedService.name} · اللاعب: {playerTag}</p>
                {notes.trim() && <p className="mt-1 text-xs text-emerald-100/70">الملاحظات: {notes}</p>}
                <p className="mt-2 text-xs font-bold">لم يتم إرسال الطلب أو حفظه أو تحصيل أي مبلغ.</p>
              </div>
            )}
          </form>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-[#090b12] px-5 py-5 text-xs text-white/35" dir="rtl">
        <span>© Xpro BOOST — تجربة مراجعة قبل الربط</span><span>الكتالوج والأسعار الفعلية ستظهر بعد اعتماد التكامل.</span>
      </div>
    </div>
  );
}

function BotSimulator({ platform }: { platform: "telegram" | "discord" }) {
  const [state, setState] = useState<BotPreviewState>(createInitialBotPreviewState);
  const screen = getBotPreviewScreen(state);
  const selectedGame = previewGames.find((game) => game.id === state.selectedGameId) ?? null;
  const selectedService = selectedGame?.services.find((service) => service.id === state.selectedServiceId) ?? null;
  const dispatch = (action: BotPreviewAction) => setState((current) => reduceBotPreview(current, action));

  const screenTitle: Record<string, string> = {
    home: "القائمة الرئيسية",
    catalog: "كتالوج الألعاب",
    services: selectedGame ? `خدمات ${selectedGame.name}` : "الخدمات",
    service: selectedService?.name ?? "تفاصيل الخدمة",
    orders: "طلباتي",
    account: "حسابي",
    help: "المساعدة",
    support: "الدعم الفني",
    draft: "معاينة الطلب",
  };

  const content = (() => {
    if (screen === "home") return "أهلاً بيك في Xpro BOOST 👋\nاختار من القائمة اللي محتاجه، وهتقدر تتصفح الخدمات وتراجع طلبك خطوة بخطوة.";
    if (screen === "catalog") return "اختار اللعبة اللي عايز تستعرض خدماتها:";
    if (screen === "services") return selectedGame ? `اللعبة المختارة: ${selectedGame.name}\nاختار الخدمة المناسبة ليك:` : "اختار لعبة أولاً.";
    if (screen === "service") return selectedService ? `${selectedService.name}\n${selectedService.description}\n\nمدة التنفيذ والسعر: بانتظار اعتماد الكتالوج.` : "تفاصيل الخدمة غير متاحة.";
    if (screen === "orders") return "قسم طلباتي هيعرض الطلبات الحقيقية بعد ربط الحساب والنظام الموحد. المعاينة الحالية لا تقرأ أي بيانات.";
    if (screen === "account") return "ملف حساب تجريبي\nنوع الحساب: عميل\nحالة الربط: غير متصل\nلا توجد بيانات شخصية أو حسابات حقيقية هنا.";
    if (screen === "help") return "المساعدة السريعة\n• تصفح الكتالوج لاختيار اللعبة والخدمة.\n• راجع التفاصيل قبل إنشاء الطلب.\n• لا تشارك كلمة مرور حساب اللعبة مع أي شخص.";
    if (screen === "support") return "مركز الدعم\nفي النسخة النهائية سيتم توجيهك إلى قناة الدعم المعتمدة. هذه الشاشة للمعاينة فقط ولا ترسل رسالة.";
    return `تم إنشاء مسودة تجريبية محلية: ${state.draftId ?? "DEMO"}\nمعرف اللاعب: ${state.playerTag}\nلم يتم إرسال الطلب أو تخزينه أو تنفيذ أي دفع.`;
  })();

  const menuActions: { label: string; icon: typeof Gamepad2; action: BotPreviewAction }[] = [
    { label: "الكتالوج", icon: Gamepad2, action: { type: "OPEN_CATALOG" } },
    { label: "طلباتي", icon: PackageCheck, action: { type: "OPEN_ORDERS" } },
    { label: "حسابي", icon: UserRound, action: { type: "OPEN_ACCOUNT" } },
    { label: "المساعدة", icon: CircleHelp, action: { type: "OPEN_HELP" } },
    { label: "الدعم", icon: MessageCircle, action: { type: "OPEN_SUPPORT" } },
  ];

  return (
    <div className="mx-auto max-w-3xl overflow-hidden rounded-[28px] border border-white/10 bg-[#0b0e15] shadow-2xl">
      <div className={`flex items-center justify-between border-b border-white/10 px-5 py-4 ${platform === "discord" ? "bg-[#23263a]" : "bg-[#172b3c]"}`}>
        <div className="flex items-center gap-3" dir="rtl">
          <div className={`flex h-10 w-10 items-center justify-center rounded-full ${platform === "discord" ? "bg-[#5865f2]" : "bg-sky-500"}`}>
            {platform === "discord" ? <MessageCircle className="h-5 w-5 text-white" /> : <Send className="h-5 w-5 text-white" />}
          </div>
          <div><p className="font-bold text-white">Xpro BOOST</p><p className="text-[11px] text-white/50">{platform === "discord" ? "Discord App Preview" : "Telegram Bot Preview"}</p></div>
        </div>
        <span className="rounded-full border border-emerald-300/20 bg-emerald-300/10 px-3 py-1 text-[10px] font-bold text-emerald-200">محاكاة محلية</span>
      </div>

      {platform === "discord" && (
        <div className="flex flex-wrap gap-2 border-b border-white/10 bg-[#171a27] p-4" dir="ltr">
          {["/menu", "/catalog", "/help"].map((command) => (
            <button key={command} type="button" onClick={() => dispatch({ type: command === "/menu" ? "HOME" : command === "/catalog" ? "OPEN_CATALOG" : "OPEN_HELP" })} className="rounded-lg border border-[#5865f2]/35 bg-[#5865f2]/10 px-3 py-2 font-mono text-xs text-[#b7beff] hover:bg-[#5865f2]/20">{command}</button>
          ))}
        </div>
      )}

      <div className="min-h-[420px] space-y-4 bg-[radial-gradient(ellipse_at_top,rgba(80,90,120,.12),transparent_65%)] p-4 sm:p-6">
        <div className="flex justify-center"><span className="rounded-full bg-white/[0.06] px-3 py-1 text-[10px] text-white/35">{screenTitle[screen]}</span></div>
        <div className="max-w-[92%] rounded-2xl rounded-tr-sm border border-white/10 bg-[#1a202c] p-4 text-right text-sm leading-7 text-white/85 sm:max-w-[82%]" dir="rtl">
          <p className="whitespace-pre-line">{content}</p>
          <p className="mt-3 text-[10px] text-white/30">Xpro BOOST · معاينة</p>
        </div>

        {screen === "home" && (
          <div className="grid max-w-[92%] grid-cols-2 gap-2 sm:max-w-[82%]">
            {menuActions.map(({ label, icon: Icon, action }) => (
              <button key={label} type="button" onClick={() => dispatch(action)} className="flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.055] px-3 py-3 text-xs font-bold text-white/85 transition hover:border-red-400/40 hover:bg-red-500/10">
                <Icon className="h-4 w-4 text-red-300" />{label}
              </button>
            ))}
          </div>
        )}

        {screen === "catalog" && (
          <div className="grid max-w-[92%] gap-2 sm:max-w-[82%]">
            {previewGames.map((game) => <button key={game.id} type="button" onClick={() => dispatch({ type: "SELECT_GAME", gameId: game.id })} className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.055] px-4 py-3 text-right text-sm text-white hover:border-red-400/40" dir="rtl"><span>{game.emoji} {game.name}</span><ChevronLeft className="h-4 w-4 text-white/35" /></button>)}
          </div>
        )}

        {screen === "services" && selectedGame && (
          <div className="grid max-w-[92%] gap-2 sm:max-w-[82%]">
            {selectedGame.services.map((service) => <button key={service.id} type="button" onClick={() => dispatch({ type: "SELECT_SERVICE", serviceId: service.id })} className="rounded-xl border border-white/10 bg-white/[0.055] px-4 py-3 text-right text-sm text-white hover:border-red-400/40" dir="rtl">{service.name}<span className="mt-1 block text-[11px] text-white/45">{service.deliveryLabel}</span></button>)}
          </div>
        )}

        {screen === "service" && selectedService && (
          <div className="max-w-[92%] space-y-3 sm:max-w-[82%]" dir="rtl">
            <label className="block text-xs text-white/65">معرف اللاعب / Player ID
              <Input value={state.playerTag} onChange={(event) => dispatch({ type: "SET_PLAYER_TAG", value: event.target.value })} minLength={2} maxLength={80} placeholder="اكتب معرف اللاعب التجريبي" className="mt-2 border-white/10 bg-white/[0.055] text-white placeholder:text-white/30" />
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={state.playerTag.trim().length < 2} onClick={() => dispatch({ type: "CREATE_DRAFT" })} className="rounded-xl bg-red-600 px-4 py-3 text-xs font-bold text-white hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-40">إنشاء معاينة الطلب</button>
              <button type="button" onClick={() => dispatch({ type: "BACK" })} className="rounded-xl border border-white/15 px-4 py-3 text-xs font-bold text-white/70 hover:bg-white/10">رجوع</button>
            </div>
          </div>
        )}

        {screen === "draft" && (
          <div className="max-w-[92%] rounded-xl border border-emerald-300/20 bg-emerald-300/[0.07] p-4 text-xs leading-6 text-emerald-100 sm:max-w-[82%]">
            <p className="font-bold">مسودة تجريبية فقط</p><p className="mt-1">لم يتم إرسال أي طلب أو تحصيل أي مبلغ.</p>
          </div>
        )}

        {screen !== "home" && (
          <div className="flex max-w-[92%] flex-wrap gap-2 sm:max-w-[82%]">
            <button type="button" onClick={() => dispatch({ type: "BACK" })} className="rounded-lg border border-white/10 px-3 py-2 text-[11px] text-white/65 hover:bg-white/10"><ArrowRight className="ml-1 inline h-3 w-3" /> رجوع</button>
            <button type="button" onClick={() => dispatch({ type: "HOME" })} className="rounded-lg border border-white/10 px-3 py-2 text-[11px] text-white/65 hover:bg-white/10"><Home className="ml-1 inline h-3 w-3" /> الرئيسية</button>
            <button type="button" onClick={() => dispatch({ type: "OPEN_HELP" })} className="rounded-lg border border-white/10 px-3 py-2 text-[11px] text-white/65 hover:bg-white/10"><CircleHelp className="ml-1 inline h-3 w-3" /> مساعدة</button>
          </div>
        )}
      </div>
      <div className="border-t border-white/10 bg-[#10131d] px-5 py-3 text-center text-[10px] text-white/35">الأزرار هنا تحاكي التفاعل فقط — لا يوجد اتصال ببوت حي.</div>
    </div>
  );
}

export default function ExperiencePreview() {
  const [mode, setMode] = useState<PreviewMode>("website");
  const activeMode = modes.find((item) => item.id === mode)!;

  return (
    <main dir="rtl" className="min-h-screen bg-[#080a10] px-3 py-5 text-white sm:px-6 sm:py-8">
      <div className="mx-auto max-w-7xl">
        <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div className="text-right">
            <div className="flex items-center gap-2 text-xs font-bold tracking-[0.2em] text-red-300" dir="ltr"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-600 font-black text-white">X</span> XPRO BOOST</div>
            <h1 className="mt-3 text-2xl font-black sm:text-3xl">مركز معاينة تجربة المنصة</h1>
            <p className="mt-2 max-w-2xl text-xs leading-6 text-white/50 sm:text-sm">راجع رحلة الموقع وأزرار Telegram وDiscord قبل اعتمادها وربطها بالنظام الفعلي.</p>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs text-white/60"><Smartphone className="h-4 w-4" /> متوافق مع الهاتف والكمبيوتر</div>
        </header>

        <PreviewNotice />

        <section className="mt-6" role="tabpanel" id="experience-panel" aria-label={activeMode.label}>
          <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="اختيار المعاينة">
            {modes.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={mode === id}
                aria-controls="experience-panel"
                onClick={() => setMode(id)}
                className={`flex min-w-[112px] flex-1 items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-bold transition sm:flex-none ${mode === id ? "border-red-400/50 bg-red-500/15 text-white shadow-lg shadow-red-950/20" : "border-white/10 bg-white/[0.035] text-white/55 hover:border-white/25 hover:text-white"}`}
              >
                <Icon className="h-4 w-4" />{label}
              </button>
            ))}
          </div>
          <div className="mb-4 flex items-center justify-between gap-3" dir="rtl">
            <p className="text-xs text-white/45">{activeMode.hint}</p>
            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-300"><span className="h-1.5 w-1.5 rounded-full bg-emerald-300" /> تفاعلات محلية</span>
          </div>
          {mode === "website" ? <WebsitePreview /> : <BotSimulator key={mode} platform={mode} />}
        </section>

        <section className="mt-6 grid gap-3 sm:grid-cols-3">
          {[
            { icon: Zap, title: "رحلة موحدة", text: "نفس أسماء الألعاب والخدمات على الموقع والبوتين." },
            { icon: ShieldCheck, title: "بدون مخاطرة", text: "لا اتصال بقاعدة البيانات أو حسابات أو مدفوعات حقيقية." },
            { icon: CheckCircle2, title: "جاهز للاعتماد", text: "بعد المراجعة نثبت تجربة الاستخدام ثم نبدأ التكامل." },
          ].map(({ icon: Icon, title, text }) => (
            <div key={title} className="rounded-2xl border border-white/10 bg-white/[0.035] p-4 text-right">
              <Icon className="mb-3 h-5 w-5 text-red-300" /><h3 className="font-bold">{title}</h3><p className="mt-2 text-xs leading-6 text-white/45">{text}</p>
            </div>
          ))}
        </section>
        <footer className="mt-8 border-t border-white/10 pt-5 text-center text-[11px] text-white/30">Xpro BOOST · Experience Preview · Not connected to production</footer>
      </div>
    </main>
  );
}
