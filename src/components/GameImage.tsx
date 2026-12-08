import { useState, type ImgHTMLAttributes } from "react";
import { Gamepad2 } from "lucide-react";
import { getGameBannerResponsive, getGameIconResponsive, resolveGameAsset, isSafeMediaUrl } from "@/lib/gameImages";
import { cn } from "@/lib/utils";

type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "srcSet" | "alt"> & {
  game: string; kind?: "icon" | "banner"; override?: string | null;
};
export default function GameImage({ game, kind = "icon", override, className, sizes, ...props }: Props) {
  const responsive = kind === "icon" ? getGameIconResponsive(game) : getGameBannerResponsive(game);
  const src = responsive?.src || (isSafeMediaUrl(override) ? override : undefined);
  const [failedSrc, setFailedSrc] = useState<string>();
  const dimensions = kind === "icon" ? { width: 192, height: 192 } : { width: 800, height: 450 };
  if (!src || failedSrc === src || (!resolveGameAsset(game) && !override)) return (
    <span role="img" aria-label={game} className={cn("inline-flex shrink-0 items-center justify-center bg-muted text-muted-foreground", kind === "banner" ? "aspect-video" : "aspect-square", className)}>
      <Gamepad2 className="h-1/2 w-1/2 max-h-16 max-w-16" aria-hidden="true" />
    </span>
  );
  return <img {...dimensions} loading="lazy" decoding="async" {...props} src={src} srcSet={responsive?.srcSet} sizes={sizes || responsive?.sizes}
    alt={`${game} — ${kind === "icon" ? "أيقونة اللعبة" : "صورة اللعبة"}`} className={cn("shrink-0", kind === "icon" ? "aspect-square object-contain" : "aspect-video object-cover", className)}
    onError={() => setFailedSrc(src)} />;
}