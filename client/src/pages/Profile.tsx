import React, { useMemo, useState } from 'react';
import { Heart, Share2, Settings, Edit2, UserPlus, UserCheck, ShieldCheck, Download, Clock3, History, Trophy } from 'lucide-react';
import { ModeIndicator } from '@/components/ModeIndicator';
import { ModeStatistics } from '@/components/ModeStatistics';
import { LevelBadge } from '@/components/LevelBadge';
import { trpc } from '@/lib/trpc';
import { useLocation } from 'wouter';
import './Profile.css';

interface UserProfile {
  id: number;
  name: string;
  avatar: string;
  bio: string;
  website?: string;
  followers: number;
  following: number;
  posts: number;
  isFollowing: boolean;
}

interface ProfilePost {
  id: number;
  content: string;
  imageUrl: string | null;
  videoUrl: string | null;
  likes: number;
  comments: number;
  shares: number;
  createdAt: Date | string;
  authorName?: string | null;
  authorHandle?: string | null;
  authorAvatar?: string | null;
  collectionName?: string;
}

interface ProfileVideo {
  id: number;
  title: string;
  description: string | null;
  videoUrl: string;
  thumbnailUrl: string | null;
  views: number;
  likes: number;
  comments: number;
  createdAt: Date | string;
}

function PostCard({ post, fallbackName }: { post: ProfilePost; fallbackName: string }) {
  const author = post.authorName || (post.authorHandle ? `@${post.authorHandle}` : fallbackName);
  return (
    <article className="overflow-hidden rounded-2xl border border-border bg-card text-card-foreground">
      <div className="flex items-center gap-3 p-4 pb-0">
        {post.authorAvatar ? (
          <img src={post.authorAvatar} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover" />
        ) : (
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-secondary font-semibold text-foreground">
            {author.replace(/^@/, "").trim().charAt(0).toUpperCase() || "?"}
          </span>
        )}
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-foreground">
            {author}
            {post.authorName && post.authorHandle ? (
              <span className="font-normal text-muted-foreground"> @{post.authorHandle}</span>
            ) : null}
          </p>
          <p className="text-xs text-muted-foreground">
            {new Date(post.createdAt).toLocaleDateString()}
            {post.collectionName ? ` · Saved in ${post.collectionName}` : ""}
          </p>
        </div>
      </div>
      {post.content && <p className="whitespace-pre-wrap break-words p-4 pb-0 text-sm text-foreground">{post.content}</p>}
      {post.imageUrl && <img src={post.imageUrl} alt="Post content" className="mt-4 max-h-96 w-full object-cover" />}
      {post.videoUrl && <video src={post.videoUrl} controls playsInline className="mt-4 max-h-96 w-full bg-black" />}
      <div className="flex gap-4 p-4 text-xs text-muted-foreground">
        <span>{post.likes.toLocaleString()} likes</span>
        <span>{post.comments.toLocaleString()} comments</span>
        <span>{post.shares.toLocaleString()} shares</span>
      </div>
    </article>
  );
}

function VideoCard({ video, onOpen }: { video: ProfileVideo; onOpen: () => void }) {
  return (
    <article className="overflow-hidden rounded-2xl border border-border bg-card text-card-foreground">
      <video src={video.videoUrl} poster={video.thumbnailUrl ?? undefined} controls playsInline preload="metadata" className="aspect-video w-full bg-black object-contain" />
      <div className="p-4">
        <button type="button" onClick={onOpen} className="text-left font-semibold text-foreground hover:underline">
          {video.title}
        </button>
        {video.description && <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{video.description}</p>}
        <p className="mt-2 text-xs text-muted-foreground">
          {video.views.toLocaleString()} views · {video.likes.toLocaleString()} likes · {video.comments.toLocaleString()} comments · {new Date(video.createdAt).toLocaleDateString()}
        </p>
      </div>
    </article>
  );
}

function TabState({ message, actionLabel, onAction }: { message: string; actionLabel?: string; onAction?: () => void }) {
  return (
    <div className="col-span-full rounded-2xl border border-border bg-card p-10 text-center text-muted-foreground">
      <p>{message}</p>
      {actionLabel && onAction && (
        <button type="button" onClick={onAction} className="mt-4 rounded-full bg-[#0866ff] px-5 py-2 text-sm font-semibold text-white">
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export default function Profile() {
  const [, setLocation] = useLocation();
  const { data: currentMode } = trpc.dualMode.getCurrentMode.useQuery();
  const { data: userStats } = trpc.profileEdit.getUserStats.useQuery();
  const { data: profile } = trpc.profileEdit.getProfile.useQuery(undefined, { retry: false });
  const { data: livenessStatus } = trpc.humanVerification.getLivenessStatus.useQuery();
  const { data: kycStatus } = trpc.kyc.getKYCStatus.useQuery();
  const { data: levelStats } = trpc.levels.getLevelStats.useQuery(undefined, { retry: false });
  const audiencePage = useMemo(() => ({ limit: 5, offset: 0 }), []);
  const { data: followersPreview } = trpc.dualMode.getFollowers.useQuery({ userId: profile?.id ?? 0, ...audiencePage }, { enabled: currentMode?.currentMode === "social" && !!profile?.id, retry: false });
  const { data: subscribersPreview } = trpc.dualMode.getSubscribers.useQuery({ creatorId: profile?.id ?? 0, ...audiencePage }, { enabled: currentMode?.currentMode === "creator" && !!profile?.id, retry: false });

  const user: UserProfile = {
    id: profile?.id ?? 0,
    name: profile?.name || "Your profile",
    avatar: (profile?.name || "T").trim().charAt(0).toUpperCase(),
    bio: profile?.bio || "",
    website: (profile?.website || "").replace(/^https?:\/\//, ""),
    followers: 0,
    following: 0,
    posts: 0,
    isFollowing: false,
  };

  const [activeTab, setActiveTab] = useState<'posts' | 'videos' | 'saved'>('posts');
  const ownPosts = trpc.feed.getUserPosts.useQuery(
    { userId: profile?.id ?? 0, limit: 30, offset: 0 },
    { enabled: !!profile?.id, retry: false },
  );
  const ownVideos = trpc.videos.getUserVideos.useQuery(
    { userId: profile?.id ?? 0, limit: 30, offset: 0 },
    { enabled: !!profile?.id, retry: false },
  );
  const savedPosts = trpc.collections.getMySavedPosts.useQuery(
    { limit: 30 },
    { enabled: !!profile?.id, retry: false },
  );

  return (
    <div className="profile-container">
      {/* Profile Header */}
      <div className="profile-header">
        <div className="profile-cover" style={(profile as { coverImage?: string | null } | undefined)?.coverImage ? { backgroundImage: `url(${(profile as { coverImage?: string | null }).coverImage})`, backgroundSize: "cover", backgroundPosition: "center" } : undefined} />
        
        <div className="profile-info">
          <div className="profile-avatar">{profile?.profileImage ? <img src={profile.profileImage} alt="" className="h-full w-full rounded-full object-cover" /> : user.avatar}</div>
          
          <div className="profile-details">
            <div className="profile-name-section">
              <div className="flex items-center gap-3">
                <h1>{user.name}</h1>
              </div>
              <div className="flex items-center gap-2">
                {levelStats && <button type="button" aria-label="Open level" onClick={() => setLocation("/level")}><LevelBadge level={levelStats.currentLevel} size="sm" /></button>}
                <button type="button" aria-label="Open settings" className="settings-btn" onClick={() => setLocation("/settings")}>
                  <Settings size={20} />
                </button>
              </div>
            </div>
            
            <div className="mb-2 flex flex-wrap items-center gap-2">
              {currentMode && <ModeIndicator mode={currentMode.currentMode} size="md" />}
              {livenessStatus?.isVerified && <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300/30 bg-emerald-400/10 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-200" title="Human presence verified"><ShieldCheck size={14} /> Human verified</span>}
            </div>
            
            <p className="profile-bio">{user.bio}</p>
            
            {user.website && (
              <a href={`https://${user.website}`} className="profile-website">
                🔗 {user.website}
              </a>
            )}
            
            {(() => { const links = ((profile?.linkedAccounts as { customLinks?: Array<{ title: string; url: string }> } | null)?.customLinks ?? []).filter((l) => l?.title && l?.url); return links.length > 0 ? (
              <div className="mb-4 flex flex-wrap gap-2">
                {links.map((link, i) => (
                  <a key={i} href={link.url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary px-3 py-1.5 text-xs font-semibold">🔗 {link.title}</a>
                ))}
              </div>
            ) : null; })()}

            <div className="profile-stats">
              <div className="stat"><span className="stat-value">{currentMode?.currentMode === "creator" ? (userStats?.videosCount ?? 0) : (userStats?.postsCount ?? user.posts)}</span><span className="stat-label">{currentMode?.currentMode === "creator" ? "Videos" : "Posts"}</span></div>
              <div className="stat"><span className="stat-value">{(currentMode?.currentMode === "creator" ? (currentMode?.statistics?.subscribers ?? 0) : (userStats?.followersCount ?? user.followers)).toLocaleString()}</span><span className="stat-label">{currentMode?.currentMode === "creator" ? "Subscribers" : "Followers"}</span></div>
              <div className="stat"><span className="stat-value">{(currentMode?.currentMode === "creator" ? (currentMode?.statistics?.totalViews ?? userStats?.lifetimeViews ?? 0) : (userStats?.followingCount ?? user.following)).toLocaleString()}</span><span className="stat-label">{currentMode?.currentMode === "creator" ? "Views" : "Following"}</span></div>
            </div>
            {userStats && <div className="mt-3 grid gap-2 text-xs text-muted-foreground sm:grid-cols-3"><span>Joined {userStats.joinedAt ? new Date(userStats.joinedAt).toLocaleDateString() : "—"}</span><span>{userStats.videosCount.toLocaleString()} video uploads</span><span>{userStats.lifetimeViews.toLocaleString()} lifetime views</span></div>}
            {kycStatus && <div className="mt-4 rounded-xl border border-amber-300/20 bg-amber-300/5 px-3 py-2 text-xs text-foreground"><span className="font-semibold text-amber-700 dark:text-amber-200">Identity verification:</span> {kycStatus.status === "approved" ? "Approved" : kycStatus.status === "pending" ? "Under review" : kycStatus.status === "rejected" ? "Needs resubmission" : "Not submitted"}. KYC is only used for monetization and payouts.</div>}
            
            <div className="profile-actions">
              <button type="button" className="action-btn secondary" onClick={() => setLocation("/profile-edit")}>
                <Edit2 size={18} /> Edit profile
              </button>
              <button
                type="button"
                className="action-btn secondary"
                onClick={async () => {
                  const url = window.location.href;
                  try {
                    if (navigator.share) await navigator.share({ title: "TRILLIONER LINK profile", url });
                    else await navigator.clipboard.writeText(url);
                  } catch {
                    // User closed the share sheet; nothing to do.
                  }
                }}
              >
                <Share2 size={18} /> Share
              </button>
            </div>
            
            <div className="mt-4 grid gap-1 text-left">
              <button type="button" onClick={() => setLocation("/offline-videos")} className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium hover:bg-accent"><Download size={20} /> Downloads<span className="ml-auto text-xs text-muted-foreground">Offline videos</span></button>
              <button type="button" onClick={() => setLocation("/watch-later")} className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium hover:bg-accent"><Clock3 size={20} /> Watch Later</button>
              <button type="button" onClick={() => setLocation("/level")} className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium hover:bg-accent"><Trophy size={20} /> Level<span className="ml-auto text-xs text-muted-foreground">Progress &amp; rewards</span></button>
            </div>

            {currentMode?.currentMode === "social" && <div className="mt-4 rounded-xl border border-border bg-secondary p-3"><p className="text-xs font-semibold uppercase tracking-wider text-[#3ea6ff]">Followers</p><div className="mt-2 flex flex-wrap gap-2">{followersPreview?.followers.map((person) => <span key={person.id} className="rounded-full bg-secondary px-2.5 py-1 text-xs text-foreground">{person.name || "Community member"}</span>)}{followersPreview?.followers.length === 0 && <span className="text-xs text-muted-foreground">Your follower list will appear here.</span>}</div></div>}
            {currentMode?.currentMode === "creator" && <div className="mt-4 rounded-xl border border-rose-300/20 bg-rose-500/5 p-3"><p className="text-xs font-semibold uppercase tracking-wider text-rose-700 dark:text-rose-200">Subscribers</p><div className="mt-2 flex flex-wrap gap-2">{subscribersPreview?.subscribers.map((person) => <span key={person.id} className="rounded-full bg-secondary px-2.5 py-1 text-xs text-foreground">{person.name || "Subscriber"}</span>)}{subscribersPreview?.subscribers.length === 0 && <span className="text-xs text-muted-foreground">Your subscriber list will appear here.</span>}</div></div>}

          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="profile-tabs">
        <button 
          className={`tab ${activeTab === 'posts' ? 'active' : ''}`}
          onClick={() => setActiveTab('posts')}
        >
          📸 Posts
        </button>
        <button 
          className={`tab ${activeTab === 'videos' ? 'active' : ''}`}
          onClick={() => setActiveTab('videos')}
        >
          🎬 Videos
        </button>
        <button 
          className={`tab ${activeTab === 'saved' ? 'active' : ''}`}
          onClick={() => setActiveTab('saved')}
        >
          🔖 Saved
        </button>
      </div>


      {activeTab === 'posts' && (
        <div className="mx-auto grid max-w-[1200px] gap-4 px-5 py-10 sm:grid-cols-2 lg:grid-cols-3">
          {!profile?.id || ownPosts.isLoading ? (
            <TabState message="Loading your posts…" />
          ) : ownPosts.isError ? (
            <TabState message="Your posts could not be loaded. Please try again." actionLabel="Try again" onAction={() => void ownPosts.refetch()} />
          ) : (ownPosts.data?.posts.length ?? 0) === 0 ? (
            <TabState message="No posts yet" actionLabel="Create your first post" onAction={() => setLocation("/feed?create=1")} />
          ) : (
            ownPosts.data!.posts.map((post) => <PostCard key={post.id} post={post} fallbackName={user.name} />)
          )}
        </div>
      )}

      {activeTab === 'videos' && (
        <div className="mx-auto grid max-w-[1200px] gap-4 px-5 py-10 sm:grid-cols-2 lg:grid-cols-3">
          {!profile?.id || ownVideos.isLoading ? (
            <TabState message="Loading your videos…" />
          ) : ownVideos.isError ? (
            <TabState message="Your videos could not be loaded. Please try again." actionLabel="Try again" onAction={() => void ownVideos.refetch()} />
          ) : (ownVideos.data?.length ?? 0) === 0 ? (
            <TabState message="No videos yet" actionLabel="Upload a video" onAction={() => setLocation("/creator-dashboard?tab=upload")} />
          ) : (
            ownVideos.data!.map((video) => (
              <VideoCard key={video.id} video={video} onOpen={() => setLocation(`/videos?video=${video.id}`)} />
            ))
          )}
        </div>
      )}

      {activeTab === 'saved' && (
        <div className="mx-auto grid max-w-[1200px] gap-4 px-5 py-10 sm:grid-cols-2 lg:grid-cols-3">
          {!profile?.id || savedPosts.isLoading ? (
            <TabState message="Loading your saved posts…" />
          ) : savedPosts.isError ? (
            <TabState message="Your saved posts could not be loaded. Please try again." actionLabel="Try again" onAction={() => void savedPosts.refetch()} />
          ) : (savedPosts.data?.length ?? 0) === 0 ? (
            <TabState message="No saved posts yet. Posts you save into a collection will appear here." actionLabel="Browse collections" onAction={() => setLocation("/collections")} />
          ) : (
            savedPosts.data!.map((post) => <PostCard key={post.id} post={post} fallbackName="Community member" />)
          )}
        </div>
      )}
    </div>
  );
}
