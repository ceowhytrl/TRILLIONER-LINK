import { useEffect, useRef, useState } from "react";
import { ExternalLink, X } from "lucide-react";
import { trpc } from "@/lib/trpc";

export type ServedAd = {
  adId: number; postId: number; advertiserUserId: number;
  ctaLabel: string; ctaUrl: string;
  content: string; imageUrl: string | null; videoUrl: string | null;
  advertiserName: string | null; advertiserHandle: string | null; advertiserAvatar: string | null;
};

/**
 * Labeled sponsored card. Impression is tracked once when it becomes visible;
 * clicks are tracked server-side. Close hides it for this session view.
 */
export default function AdCard({ ad, placement, hostCreatorId }: {
  ad: ServedAd; placement: "feed" | "videos"; hostCreatorId?: number;
}) {
  const [closed, setClosed] = useState(false);
  const ref = useRef<HTMLElement | null>(null);
  const tracked = useRef(false);
  const trackImpression = trpc.ads.trackImpression.useMutation();
  const trackClick = trpc.ads.trackClick.useMutation();
  const mutateImpression = trackImpression.mutate;

  useEffect(() => {
    const el = ref.current;
    if (!el || tracked.current) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting) && !tracked.current) {
        tracked.current = true;
        mutateImpression({ adId: ad.adId, placement, hostCreatorId });
        observer.disconnect();
      }
    }, { threshold: 0.5 });
    observer.observe(el);
    return () => observer.disconnect();
  }, [ad.adId, placement, hostCreatorId, mutateImpression]);

  if (closed) return null;
  const external = /^https?:\/\//i.test(ad.ctaUrl);
  return (
    <article ref={ref} aria-label="Sponsored advertisement"
      className="overflow-hidden rounded-2xl border border-border bg-card text-foreground">
      <div className="flex items-center gap-3 p-4 pb-2">
        <div className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-[#0866ff] text-sm font-bold text-white">
          {ad.advertiserAvatar
            ? <img src={ad.advertiserAvatar} alt="" className="h-full w-full object-cover" />
            : (ad.advertiserName || ad.advertiserHandle || "?").charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{ad.advertiserName || (ad.advertiserHandle ? `@${ad.advertiserHandle}` : "Advertiser")}</p>
          <p className="text-xs text-muted-foreground">
            <span className="font-semibold text-amber-600 dark:text-amber-300">Ad</span> · Sponsored
            {ad.advertiserHandle ? ` · @${ad.advertiserHandle}` : ""}
          </p>
        </div>
        <button type="button" onClick={() => setClosed(true)} aria-label="Close ad"
          className="rounded-full p-1.5 text-muted-foreground hover:bg-accent"><X className="h-4 w-4" /></button>
      </div>
      <p className="whitespace-pre-line px-4 pb-3 text-sm">{ad.content}</p>
      {ad.imageUrl && <img src={ad.imageUrl} alt="" className="max-h-80 w-full object-cover" loading="lazy" />}
      {!ad.imageUrl && ad.videoUrl && (
        <video src={ad.videoUrl} className="max-h-80 w-full bg-black object-contain" controls playsInline preload="metadata" />
      )}
      <div className="p-4 pt-3">
        <a href={ad.ctaUrl} {...(external ? { target: "_blank", rel: "noreferrer noopener sponsored" } : {})}
          onClick={() => trackClick.mutate({ adId: ad.adId, placement, hostCreatorId })}
          className="inline-flex items-center gap-2 rounded-full bg-[#0866ff] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0866ff]/90">
          {ad.ctaLabel}{external && <ExternalLink className="h-4 w-4" />}
        </a>
      </div>
    </article>
  );
}
