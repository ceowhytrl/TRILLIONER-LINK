import { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import VideoFeedSkeleton from "@/components/VideoFeedSkeleton";
import { Clock3, Heart, RefreshCw } from "lucide-react";
import { ReactionPicker } from "@/components/VideoReactionControls";
import VideoShareMenu from "@/components/VideoShareMenu";
import { isWatchLaterSaved, toggleWatchLater } from "@/lib/watchLater";
import { toast } from "sonner";

export function ReelsPage() {
  const { user, isAuthenticated } = useAuth();
  const addToHistory = trpc.history.addToHistory.useMutation();
  const historyRecorded = useRef<Set<number>>(new Set());
  const [, setLocation] = useLocation();
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [pullStart, setPullStart] = useState<number | null>(null);
  const [pullDistance, setPullDistance] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const formTouchStart = useRef<number | null>(null);
  const [selectedReactions, setSelectedReactions] = useState<Record<number, string>>({});
  const [heartBurstId, setHeartBurstId] = useState<number | null>(null);
  const [watchLaterSaved, setWatchLaterSaved] = useState<Record<number, boolean>>({});
  const [formData, setFormData] = useState({
    videoUrl: "",
    caption: "",
    thumbnail: "",
    duration: 0,
  });

  const { data: trendingReels, isLoading: loadingReels, isError: reelsError, refetch: refetchReels } = trpc.reels.getTrendingReels.useQuery({
    limit: 20,
  });

  const utils = trpc.useUtils();
  const createReelMutation = trpc.reels.createReel.useMutation({ onSuccess: async () => { await utils.reels.getTrendingReels.invalidate(); toast.success("Short published."); }, onError: () => toast.error("Could not publish the Short. Please try again.") });
  const refreshShorts = async () => { if (refreshing) return; setRefreshing(true); try { await refetchReels(); } finally { setRefreshing(false); } };
  const onFeedTouchStart = (event: React.TouchEvent) => { const y = event.touches[0]?.clientY ?? null; formTouchStart.current = y; setPullStart(typeof window !== "undefined" && window.scrollY <= 4 ? y : null); };
  const onFeedTouchMove = (event: React.TouchEvent) => { if (pullStart === null) return; const current = event.touches[0]?.clientY ?? pullStart; setPullDistance(Math.min(96, Math.max(0, current - pullStart))); };
  const onFeedTouchEnd = (event: React.TouchEvent) => { if (formTouchStart.current === null) return; const delta = (event.changedTouches[0]?.clientY ?? formTouchStart.current) - formTouchStart.current; if (pullDistance >= 72) void refreshShorts(); formTouchStart.current = null; setPullStart(null); setPullDistance(0); if (pullDistance < 72 && Math.abs(delta) > 48) return; };
  const likeReelMutation = trpc.reels.likeReel.useMutation();
  const shareToStory = trpc.stories.shareToStory.useMutation();

  const handleCreateReel = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createReelMutation.mutateAsync({
        videoUrl: formData.videoUrl,
        caption: formData.caption,
        thumbnail: formData.thumbnail,
        duration: formData.duration,
      });
      setFormData({ videoUrl: "", caption: "", thumbnail: "", duration: 0 });
      setShowCreateForm(false);
    } catch (error) {
      console.error("Failed to create reel:", error);
    }
  };

  const handleLikeReel = async (reelId: number) => {
    try {
      await likeReelMutation.mutateAsync({ reelId });
    } catch (error) {
      console.error("Failed to like reel:", error);
    }
  };
  useEffect(() => { if (trendingReels) setWatchLaterSaved(Object.fromEntries(trendingReels.map((reel) => [reel.id, isWatchLaterSaved(reel.id, "short")]))); }, [trendingReels]);
  const handleDoubleTapReel = (reelId: number) => { setHeartBurstId(reelId); window.setTimeout(() => setHeartBurstId((current) => current === reelId ? null : current), 850); void handleLikeReel(reelId); };
  const chooseReelReaction = (reelId: number, reaction: string) => { setSelectedReactions((current) => ({ ...current, [reelId]: reaction })); void handleLikeReel(reelId); };
  const recordReelPlayback = (reelId: number) => { if (!isAuthenticated || historyRecorded.current.has(reelId)) return; historyRecorded.current.add(reelId); void addToHistory.mutateAsync({ reelId }).catch(() => { historyRecorded.current.delete(reelId); }); };
  const saveReelToWatchLater = (reel: NonNullable<typeof trendingReels>[number]) => { const result = toggleWatchLater({ id: reel.id, title: reel.caption || "TRILLIONER LINK Short", description: reel.caption, videoUrl: reel.videoUrl, thumbnailUrl: reel.thumbnail, creatorName: `Creator #${reel.userId}`, mediaType: "short" }); setWatchLaterSaved((current) => ({ ...current, [reel.id]: result.saved })); toast.success(result.saved ? "Short added to Watch Later." : "Short removed from Watch Later."); };
  const shareReelToStory = async (reel: NonNullable<typeof trendingReels>[number]) => { if (!isAuthenticated) { setLocation("/login"); return; } try { await shareToStory.mutateAsync({ mediaUrl: reel.videoUrl, mediaType: "video", caption: reel.caption || "TRILLIONER LINK Short", sourceType: "reel", sourceId: reel.id }); toast.success("Short added to your Story."); } catch (error) { toast.error(error instanceof Error ? error.message : "Could not share this Short to your Story."); } };

  return (
    <div className="min-h-screen bg-[#0f0f0f] p-4" onTouchStart={onFeedTouchStart} onTouchMove={onFeedTouchMove} onTouchEnd={onFeedTouchEnd}><div className={`mx-auto flex items-center justify-center overflow-hidden text-xs text-[#aaaaaa] transition-all ${pullDistance > 0 || refreshing ? "h-9 opacity-100" : "h-0 opacity-0"}`} style={{ transform: `translateY(${Math.min(pullDistance, 20)}px)` }} aria-live="polite"><RefreshCw className={`mr-2 h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />{refreshing ? "Refreshing Reels…" : pullDistance >= 72 ? "Release to refresh" : "Pull down to refresh"}</div>
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-6 flex items-center justify-between"><h1 className="text-2xl font-bold text-white">Reels</h1><Button onClick={() => setLocation("/videos")} variant="outline" className="rounded-full border-0 bg-[#272727] text-white hover:bg-[#3d3d3d] hover:text-white">Videos</Button></div>

        {user && <Button onClick={() => setLocation("/creator-dashboard")} className="mb-6 rounded-full bg-white font-semibold text-black hover:bg-[#e5e5e5]">+ Upload Reel</Button>}

        {/* Trending Reels */}
        <div>
          <h2 className="text-2xl font-bold text-white mb-4">Trending Reels</h2>
          {loadingReels ? (
            <VideoFeedSkeleton variant="short" />
          ) : reelsError ? (
            <Card className="border-rose-300/30 bg-rose-500/10 p-6 text-rose-100"><p className="font-semibold">Reels are temporarily unavailable.</p><p className="mt-1 text-sm text-rose-100/70">Refresh the page and try again shortly.</p><Button onClick={() => void refetchReels()} variant="outline" className="mt-4 border-white/20 bg-transparent text-white">Retry</Button></Card>
          ) : trendingReels && trendingReels.length > 0 ? (
            <div className="mx-auto max-w-2xl space-y-6">
              {trendingReels.map((reel) => (
                <Card
                  key={reel.id}
                  className="relative overflow-hidden rounded-2xl border border-[#272727] bg-[#0f0f0f] p-4 shadow-2xl  transition-colors hover:border-[#3d3d3d]" onDoubleClick={() => handleDoubleTapReel(reel.id)}
                >
                  {heartBurstId === reel.id && <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center" aria-hidden="true"><Heart className="h-24 w-24 animate-ping text-rose-400 drop-shadow-[0_0_20px_rgba(251,113,133,0.8)]" /></div>}
                  <video src={reel.videoUrl} poster={reel.thumbnail || undefined} controls playsInline loop={!reel.clipStart && !reel.clipEnd} onLoadedMetadata={(e) => { if (reel.clipStart) e.currentTarget.currentTime = reel.clipStart; }} onTimeUpdate={(e) => { if (reel.clipEnd && e.currentTarget.currentTime >= reel.clipEnd) { e.currentTarget.currentTime = reel.clipStart ?? 0; void e.currentTarget.play().catch(() => {}); } }} onPlay={() => recordReelPlayback(reel.id)} className="aspect-[9/16] max-h-[72vh] w-full rounded-xl mb-3 bg-black object-cover" aria-label={reel.caption || "Short video"} />
                  <p className="text-[#f1f1f1] text-sm mb-3 line-clamp-2">{reel.caption}</p>
                  <div className="flex justify-between items-center text-xs text-[#aaaaaa] mb-3">
                    <span>👁️ {reel.views} views</span>
                    <span>❤️ {reel.likes} likes</span>
                    <span>💬 {reel.comments} comments</span>
                  </div>
                  <div className="flex items-center gap-2"><ReactionPicker compact selected={selectedReactions[reel.id]} onSelect={(reaction) => chooseReelReaction(reel.id, reaction)} onLike={() => void handleLikeReel(reel.id)} /><VideoShareMenu title={reel.caption || "TRILLIONER LINK Short"} text={reel.caption || undefined} url={`${window.location.origin}/shorts?video=${reel.id}`} /><button type="button" aria-label="Share Short to Story" onClick={() => void shareReelToStory(reel)} disabled={shareToStory.isPending} className="grid h-10 w-10 place-items-center rounded-full bg-white/10 text-white transition hover:bg-white/20 disabled:opacity-50">{shareToStory.isPending ? "…" : "✦"}</button><button type="button" aria-label={watchLaterSaved[reel.id] ? "Remove Short from Watch Later" : "Save Short to Watch Later"} onClick={() => saveReelToWatchLater(reel)} className={`grid h-10 w-10 place-items-center rounded-full transition ${watchLaterSaved[reel.id] ? "bg-amber-300 text-[#0f0f0f]" : "bg-white/10 text-white hover:bg-white/20"}`}><Clock3 className="h-4 w-4" /></button></div>
                </Card>
              ))}
            </div>
          ) : (
            <Card className="border-white/10 bg-white/5 p-8 text-center"><p className="text-[#f1f1f1]">No Reels yet.</p><p className="mt-2 text-sm text-[#aaaaaa]">Be the first creator to publish a Reel.</p>{user && <Button className="mt-5 rounded-full bg-white font-semibold text-black hover:bg-[#e5e5e5]" onClick={() => setLocation("/creator-dashboard")}>Upload a Reel</Button>}</Card>
          )}
        </div>
      </div>
    </div>
  );
}
