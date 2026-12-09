import { ExternalLink, Gamepad2, MessageCircle, Users } from "lucide-react";
import { Button } from "@/components/ui/button";

const DISCORD_SERVER_ID = "1483786269208346644";
const DISCORD_WIDGET_URL = `https://discord.com/widget?id=${DISCORD_SERVER_ID}&theme=dark`;
const DISCORD_SERVER_URL = `https://discord.com/channels/${DISCORD_SERVER_ID}`;

const DiscordCommunity = () => (
  <section id="discord-community" className="relative z-10 mx-auto max-w-6xl px-4 py-16 sm:px-6">
    <div className="relative overflow-hidden rounded-3xl border border-[#5865F2]/30 bg-card/70 p-5 shadow-[0_24px_80px_-35px_rgba(88,101,242,.45)] backdrop-blur sm:p-8 md:p-10">
      <div className="pointer-events-none absolute -left-20 -top-20 h-64 w-64 rounded-full bg-[#5865F2]/15 blur-[90px]" />
      <div className="relative grid items-center gap-8 md:grid-cols-[1fr_360px]">
        <div dir="rtl" className="text-right">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#5865F2]/30 bg-[#5865F2]/10 px-3 py-1.5 text-xs font-bold text-[#9da8ff]">
            <Users className="h-4 w-4" />
            مجتمع Xpro BOOST
          </div>
          <h2 className="mb-4 font-display text-3xl font-black leading-tight sm:text-4xl">
            العب، تواصل، وارتقِ <span className="text-[#8b98ff]">مع مجتمعنا.</span>
          </h2>
          <p className="mb-6 max-w-xl text-sm leading-8 text-muted-foreground sm:text-base">
            انضم إلى مجتمع Xpro BOOST على Discord لمتابعة الإعلانات، والتواصل مع اللاعبين، والحصول على المساعدة ومشاركة تجاربك.
          </p>
          <div className="mb-7 flex flex-wrap gap-3 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-background/50 px-3 py-2"><MessageCircle className="h-4 w-4 text-[#8b98ff]" /> دعم وتواصل</span>
            <span className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-background/50 px-3 py-2"><Gamepad2 className="h-4 w-4 text-[#8b98ff]" /> مجتمع اللاعبين</span>
          </div>
          <Button asChild size="lg" className="bg-[#5865F2] px-7 font-bold text-white hover:bg-[#4752c4]">
            <a href={DISCORD_SERVER_URL} target="_blank" rel="noopener noreferrer">
              افتح مجتمع Discord <ExternalLink className="mr-2 h-4 w-4" />
            </a>
          </Button>
          <p className="mt-3 text-xs text-muted-foreground">
            يمكنك الانضمام مباشرة من نافذة Discord إذا كان عرض السيرفر مفعّلًا.
          </p>
        </div>
        <div className="mx-auto w-full max-w-[360px] overflow-hidden rounded-2xl border border-[#5865F2]/30 bg-[#202225] shadow-xl">
          <iframe
            title="مجتمع Xpro BOOST على Discord"
            src={DISCORD_WIDGET_URL}
            width="100%"
            height="480"
            allowTransparency
            sandbox="allow-popups allow-popups-to-escape-sandbox allow-same-origin allow-scripts"
            loading="lazy"
            className="block w-full"
          />
        </div>
      </div>
    </div>
  </section>
);

export default DiscordCommunity;
