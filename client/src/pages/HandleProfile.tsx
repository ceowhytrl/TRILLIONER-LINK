import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { ArrowLeft, Check, Copy, Download, Link2, MessageCircle, Pencil, Share2, Sparkles, UserPlus } from "lucide-react";
import { Link, useLocation, useParams } from "wouter";
import { Card } from "@/components/ui/card";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { toast } from "sonner";
import JoinMembership from "@/components/memberships/JoinMembership";

export function getPublicProfileUrl(handle: string, origin = typeof window !== "undefined" ? window.location.origin : "") {
  return `${origin}/@${handle.replace(/^@+/, "")}`;
}

export default function HandleProfile() {
  const params = useParams<{ handle?: string; id?: string }>();
  const handle = params.handle ?? "";
  const userId = params.id ? Number(params.id) : NaN;
  const byId = Number.isFinite(userId) && userId > 0;
  const { user: viewer } = useAuth();
  const [, setLocation] = useLocation();
  const [tab, setTab] = useState<"posts" | "videos">("posts");

  const byHandleQuery = trpc.profileEdit.getByHandle.useQuery(
    { handle },
    { enabled: !byId && handle.length > 0, retry: false, staleTime: 60_000 },
  );
  const byIdQuery = trpc.profileEdit.getById.useQuery(
    { userId: byId ? userId : 0 },
    { enabled: byId, retry: false, staleTime: 60_000 },
  );
  const profile = byId ? byIdQuery : byHandleQuery;
  const publicProfile = profile.data;

  const postsQuery = trpc.feed.getUserPosts.useQuery(
    { userId: publicProfile?.id ?? 0, limit: 20, offset: 0 },
    { enabled: Boolean(publicProfile?.id) && tab === "posts", retry: false },
  );
  const videosQuery = trpc.videos.getUserVideos.useQuery(
    { userId: publicProfile?.id ?? 0, limit: 20, offset: 0 },
    { enabled: Boolean(publicProfile?.id) && tab === "videos", retry: false },
  );

  const trackSocialClick = trpc.profileEdit.trackSocialLinkClick.useMutation();
  const [followed, setFollowed] = useState(false);
  const followTouched = useRef(false);
  const followMutation = trpc.dualMode.followUser.useMutation({ onError: (e) => { setFollowed(false); toast.error(e.message || "Could not follow. Please log in first."); } });
  const unfollowMutation = trpc.dualMode.unfollowUser.useMutation({ onError: (e) => { setFollowed(true); toast.error(e.message || "Could not unfollow."); } });
  const subscribeMutation = trpc.dualMode.subscribeToCreator.useMutation({ onError: (e) => { setFollowed(false); toast.error(e.message || "Could not subscribe. Please log in first."); } });
  const unsubscribeMutation = trpc.dualMode.unsubscribeFromCreator.useMutation({ onError: (e) => { setFollowed(true); toast.error(e.message || "Could not unsubscribe."); } });
  const [copied, setCopied] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState("");
  const browserNavigator = typeof navigator === "undefined" ? undefined : navigator;
  const clipboard = typeof navigator === "undefined" ? undefined : (navigator as Navigator & { clipboard?: Clipboard }).clipboard;
  const profileUrl = publicProfile
    ? publicProfile.handle
      ? getPublicProfileUrl(publicProfile.handle)
      : `${typeof window !== "undefined" ? window.location.origin : ""}/user/${publicProfile.id}`
    : "";
  const isOwn = Boolean(publicProfile && viewer?.id === publicProfile.id);

  useEffect(() => {
    if (!followTouched.current && profile.data) {
      setFollowed(Boolean(profile.data.accountMode === "creator" ? profile.data.isSubscribed : profile.data.isFollowing));
    }
  }, [profile.data]);
  useEffect(() => {
    if (!profileUrl) { setQrDataUrl(""); return; }
    void QRCode.toDataURL(profileUrl, { width: 320, margin: 2, errorCorrectionLevel: "M", color: { dark: "#0f0f0f", light: "#ffffff" } })
      .then(setQrDataUrl).catch(() => setQrDataUrl(""));
  }, [profileUrl]);

  if (profile.isLoading) {
    return <main className="grid min-h-screen place-items-center bg-background text-foreground"><div className="h-12 w-12 animate-spin rounded-full border-2 border-border border-t-transparent" aria-label="Loading profile" /></main>;
  }
  if (!publicProfile) {
    return (
      <main className="grid min-h-screen place-items-center bg-background p-6 text-foreground">
        <Card className="max-w-md border-border bg-secondary p-8 text-center">
          <p className="text-sm uppercase tracking-[0.2em] text-[#3ea6ff]">TRILLIONER LINK</p>
          <h1 className="mt-3 text-2xl font-bold">Profile not found</h1>
          <p className="mt-2 text-muted-foreground">This profile may be unavailable or has not been claimed.</p>
          <Link href="/explore"><button className="mt-5 inline-flex items-center gap-2 rounded-xl bg-foreground px-4 py-2 text-sm font-semibold text-background"><ArrowLeft className="h-4 w-4" />Back to explore</button></Link>
        </Card>
      </main>
    );
  }

  const isCreator = publicProfile.accountMode === "creator";
  const socialLabels: Record<string, string> = { facebook: "Facebook", instagram: "Instagram", twitter: "X / Twitter", youtube: "YouTube", tiktok: "TikTok" };
  const socialLinks = publicProfile.socialLinks ?? [];
  const badgeLabels: Record<string, string> = { "signal-scout": "Signal Scout", "orbit-builder": "Orbit Builder" };
  const displayName = publicProfile.name || (publicProfile.handle ? `@${publicProfile.handle}` : "TRILLIONER LINK member");

  const shareProfile = async () => {
    try {
      if (browserNavigator && "share" in browserNavigator) await browserNavigator.share({ title: `${displayName} on TRILLIONER LINK`, text: "View this profile on TRILLIONER LINK", url: profileUrl });
      else if (clipboard) await clipboard.writeText(profileUrl);
      else throw new Error("Clipboard unavailable");
      setCopied(true); toast.success("Profile link copied and ready to share."); window.setTimeout(() => setCopied(false), 1800);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      toast.error("We could not share this profile link.");
    }
  };

  const toggleFollow = () => {
    if (!viewer) { setLocation("/login"); return; }
    followTouched.current = true;
    const was = followed;
    setFollowed(!was);
    if (isCreator) {
      if (was) unsubscribeMutation.mutate({ creatorId: publicProfile.id });
      else subscribeMutation.mutate({ creatorId: publicProfile.id });
    } else if (was) unfollowMutation.mutate({ targetUserId: publicProfile.id });
    else followMutation.mutate({ targetUserId: publicProfile.id });
  };

  const stats: Array<[string, string]> = [
    [isCreator ? "Subscribers" : "Followers", (isCreator ? publicProfile.subscribers : publicProfile.followers).toLocaleString()],
    ["Following", publicProfile.following.toLocaleString()],
    ["Posts", publicProfile.postCount.toLocaleString()],
    ["Videos", publicProfile.videoUploads.toLocaleString()],
    ["Views", publicProfile.lifetimeViews.toLocaleString()],
  ];

  return (
    <main className="min-h-screen bg-background px-4 py-6 text-foreground sm:px-8">
      <div className="mx-auto max-w-3xl">
        <Card className="overflow-hidden border-border bg-secondary">
          {publicProfile.coverImage ? (
            <img src={publicProfile.coverImage} alt="" className="h-36 w-full object-cover sm:h-48" />
          ) : (
            <div className="h-36 bg-muted sm:h-48" aria-hidden="true" />
          )}
          <div className="px-6 pb-8">
            <div className="-mt-12 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex items-end gap-4">
                <div className="grid h-24 w-24 shrink-0 place-items-center overflow-hidden rounded-full border-4 border-background bg-[#0866ff] text-3xl font-bold text-white">
                  {publicProfile.profileImage ? <img src={publicProfile.profileImage} alt="" className="h-full w-full object-cover" /> : displayName.replace(/^@/, "").charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0 pb-1">
                  <h1 className="truncate text-2xl font-bold">{displayName}</h1>
                  <p className="flex flex-wrap items-center gap-2 text-muted-foreground">
                    {publicProfile.handle ? `@${publicProfile.handle}` : "TRILLIONER LINK member"}
                    {publicProfile.activeProfileBadge && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary px-2 py-0.5 text-xs font-semibold text-[#3ea6ff]">
                        <Sparkles className="h-3 w-3" />{badgeLabels[publicProfile.activeProfileBadge] ?? "Profile badge"}
                      </span>
                    )}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {isOwn ? (
                  <button type="button" onClick={() => setLocation("/profile-edit")} className="inline-flex items-center justify-center gap-2 rounded-full bg-secondary px-5 py-3 font-semibold text-foreground transition hover:bg-accent">
                    <Pencil className="h-4 w-4" />Edit profile
                  </button>
                ) : (
                  <>
                    {isCreator && <JoinMembership creatorId={publicProfile.id} creatorName={publicProfile.name} />}
                    <button type="button" aria-pressed={followed} onClick={toggleFollow} className={`inline-flex items-center justify-center gap-2 rounded-full px-5 py-3 font-semibold ${followed ? "bg-secondary text-foreground hover:bg-accent" : "bg-[#0866ff] text-white hover:bg-[#0756d6]"}`}>
                      <UserPlus className="h-4 w-4" />{followed ? (isCreator ? "Subscribed" : "Following") : (isCreator ? "Subscribe" : "Follow")}
                    </button>
                    <button type="button" onClick={() => setLocation(viewer ? "/messages" : "/login")} className="inline-flex items-center justify-center gap-2 rounded-full bg-secondary px-5 py-3 font-semibold text-foreground transition hover:bg-accent">
                      <MessageCircle className="h-4 w-4" />Message
                    </button>
                  </>
                )}
                <button type="button" onClick={() => void shareProfile()} className="inline-flex items-center justify-center gap-2 rounded-full border border-border bg-secondary px-4 py-3 font-semibold transition hover:bg-accent" aria-label="Share profile">
                  {copied ? <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-300" /> : browserNavigator && "share" in browserNavigator ? <Share2 className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copied ? "Copied" : "Share"}
                </button>
                <button type="button" onClick={() => setShowQr(true)} disabled={!qrDataUrl} className="inline-flex items-center justify-center gap-2 rounded-full border border-border bg-secondary px-4 py-3 font-semibold text-[#3ea6ff] transition hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50">
                  <span className="text-base leading-none">▦</span>QR
                </button>
              </div>
            </div>

            <p className="mt-6 max-w-2xl text-foreground">{publicProfile.bio || (isCreator ? "Creator content, videos, and community updates." : "Connecting with people and communities on TRILLIONER LINK.")}</p>
            <p className="mt-2 text-sm text-muted-foreground">Joined {new Date(publicProfile.createdAt).toLocaleDateString()}</p>

            {socialLinks.length > 0 && (
              <div className="mt-5 flex flex-wrap gap-2" aria-label="Social links">
                {socialLinks.map(({ provider, url }) => (
                  <a key={provider} href={url} target="_blank" rel="noreferrer noopener" onClick={() => { if (publicProfile.handle) void trackSocialClick.mutateAsync({ handle: publicProfile.handle, provider }).catch(() => undefined); }} className="inline-flex items-center gap-2 rounded-full border border-border bg-secondary px-3 py-2 text-xs font-semibold text-foreground transition hover:bg-accent">
                    <Link2 className="h-3.5 w-3.5 text-[#3ea6ff]" />{socialLabels[provider] ?? provider}
                  </a>
                ))}
              </div>
            )}
            {(publicProfile.customLinks ?? []).length > 0 && (
              <div className="mt-5 flex flex-wrap gap-2" aria-label="Links">
                {publicProfile.customLinks!.map((link, i) => (
                  <a key={i} href={link.url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-2 rounded-full border border-border bg-secondary px-3 py-2 text-xs font-semibold text-foreground transition hover:bg-accent">
                    <Link2 className="h-3.5 w-3.5 text-[#3ea6ff]" />{link.title}
                  </a>
                ))}
              </div>
            )}

            <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2" aria-label="Profile statistics">
              {stats.map(([label, value]) => (
                <p key={label} className="text-sm text-muted-foreground"><span className="text-base font-bold text-foreground">{value}</span> {label}</p>
              ))}
            </div>

            <div className="mt-6 flex border-b border-border" role="tablist" aria-label="Profile content">
              {(["posts", "videos"] as const).map((t) => (
                <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`px-5 py-3 text-base font-semibold capitalize transition ${tab === t ? "border-b-2 border-foreground text-foreground" : "text-muted-foreground hover:text-foreground"}`}>
                  {t}
                </button>
              ))}
            </div>

            {tab === "posts" && (
              <div className="mt-4 grid gap-3">
                {postsQuery.isLoading ? <p className="py-8 text-center text-sm text-muted-foreground">Loading posts…</p>
                  : postsQuery.isError ? <p className="py-8 text-center text-sm text-muted-foreground">Posts could not be loaded. <button type="button" className="font-semibold text-[#3ea6ff]" onClick={() => void postsQuery.refetch()}>Try again</button></p>
                  : (postsQuery.data?.posts.length ?? 0) === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">No posts yet.</p>
                  : postsQuery.data!.posts.map((post: any) => (
                    <article key={post.id} className="rounded-xl border border-border bg-muted p-4">
                      <p className="whitespace-pre-wrap break-words text-foreground">{post.content}</p>
                      {post.imageUrl && <img src={post.imageUrl} alt="" className="mt-3 max-h-96 w-full rounded-lg object-cover" />}
                      <p className="mt-3 text-xs text-muted-foreground">{new Date(post.createdAt).toLocaleDateString()} · {post.likes ?? 0} likes · {post.comments ?? 0} comments</p>
                    </article>
                  ))}
              </div>
            )}
            {tab === "videos" && (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {videosQuery.isLoading ? <p className="py-8 text-center text-sm text-muted-foreground sm:col-span-2">Loading videos…</p>
                  : videosQuery.isError ? <p className="py-8 text-center text-sm text-muted-foreground sm:col-span-2">Videos could not be loaded. <button type="button" className="font-semibold text-[#3ea6ff]" onClick={() => void videosQuery.refetch()}>Try again</button></p>
                  : (videosQuery.data?.length ?? 0) === 0 ? <p className="py-8 text-center text-sm text-muted-foreground sm:col-span-2">No videos yet.</p>
                  : videosQuery.data!.map((video: any) => (
                    <button key={video.id} type="button" onClick={() => setLocation(`/videos?video=${video.id}`)} className="overflow-hidden rounded-xl border border-border bg-muted text-left transition hover:bg-accent">
                      {video.thumbnailUrl ? <img src={video.thumbnailUrl} alt="" className="aspect-video w-full object-cover" /> : <div className="grid aspect-video w-full place-items-center bg-background text-sm text-muted-foreground">Video</div>}
                      <div className="p-3">
                        <p className="line-clamp-2 font-semibold text-foreground">{video.title}</p>
                        <p className="mt-1 text-xs text-muted-foreground">{(video.views ?? 0).toLocaleString()} views · {new Date(video.createdAt).toLocaleDateString()}</p>
                      </div>
                    </button>
                  ))}
              </div>
            )}
          </div>
        </Card>

        {showQr && (
          <div role="dialog" aria-modal="true" aria-labelledby="qr-title" className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-4 backdrop-blur-sm">
            <div className="w-full max-w-sm rounded-3xl border border-border bg-background p-6 text-center shadow-2xl">
              <div className="flex items-center justify-between">
                <div className="text-left">
                  <p className="text-xs uppercase tracking-[0.2em] text-[#3ea6ff]">Scan to connect</p>
                  <h2 id="qr-title" className="mt-1 text-xl font-bold">Profile QR code</h2>
                </div>
                <button onClick={() => setShowQr(false)} className="rounded-full px-3 py-1 text-xl text-muted-foreground hover:bg-accent" aria-label="Close QR code">×</button>
              </div>
              {qrDataUrl && <img src={qrDataUrl} alt={`QR code for ${displayName}`} className="mx-auto mt-6 aspect-square w-64 rounded-2xl bg-card p-3" />}
              <p className="mt-4 break-all text-xs text-muted-foreground">{profileUrl}</p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <button onClick={() => void shareProfile()} className="inline-flex items-center gap-2 rounded-xl bg-[#0866ff] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0756d6]"><Copy className="h-4 w-4" />Copy profile link</button>
                <a href={qrDataUrl} download={`trillioner-link-${publicProfile.handle ?? publicProfile.id}-qr.png`} className="inline-flex items-center gap-2 rounded-xl border border-border bg-secondary px-4 py-2 text-sm font-semibold text-foreground hover:bg-accent"><Download className="h-4 w-4" />Download QR</a>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
