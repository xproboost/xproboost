import { useEffect } from "react";

// Covers older image surfaces as well as logos/payment media; a failed srcSet must be cleared too.
export default function ImageReliability() {
  useEffect(() => {
    const recover = (event: Event) => {
      const image = event.target;
      if (!(image instanceof HTMLImageElement) || image.dataset.recovered === "true") return;
      image.dataset.recovered = "true";
      image.removeAttribute("srcset");
      const theme = getComputedStyle(document.documentElement);
      const foreground = `hsl(${theme.getPropertyValue("--muted-foreground").trim()})`;
      const background = `hsl(${theme.getPropertyValue("--muted").trim()})`;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 90"><rect width="160" height="90" fill="${background}"/><g fill="none" stroke="${foreground}" stroke-width="3" stroke-linecap="round"><path d="M62 33h36c8 0 15 22 10 27-4 4-12-7-16-7H68c-4 0-12 11-16 7-5-5 2-27 10-27Z"/><path d="M65 40v10m-5-5h10m24-3h1m5 6h1"/></g></svg>`;
      image.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
    };
    document.addEventListener("error", recover, true);
    return () => document.removeEventListener("error", recover, true);
  }, []);
  return null;
}