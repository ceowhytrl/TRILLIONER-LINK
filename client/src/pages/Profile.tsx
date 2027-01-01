import React, { useMemo, useState } from 'react';
import { Heart, MessageCircle, Share2, Settings, Edit2, UserPlus, UserCheck, ShieldCheck, Download, Clock3, History } from 'lucide-react';
import { LevelBadge } from '@/components/LevelBadge';
import { LevelProgressBar } from '@/components/LevelProgressBar';
import { ModeIndicator } from '@/components/ModeIndicator';
import { DualModeButton } from '@/components/DualModeButton';
import { ModeStatistics } from '@/components/ModeStatistics';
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

interface Post {
  id: number;
  image: string;
  likes: number;
  comments: number;
}

export default function Profile() {
  const [, setLocation] = useLocation();
  const { data: currentMode } = trpc.dualMode.getCurrentMode.useQuery();
  const { data: levelStats } = trpc.levels.getLevelStats.useQuery();
  const { data: userStats } = trpc.profileEdit.getUserStats.useQuery();
  const { data: profile } = trpc.profileEdit.getProfile.useQuery(undefined, { retry: false });
  const { data: livenessStatus } = trpc.humanVerification.getLivenessStatus.useQuery();
  const { data: kycStatus } = trpc.kyc.getKYCStatus.useQuery();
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

  const posts: Post[] = [];

  const [isFollowing, setIsFollowing] = useState(user.isFollowing);
  const [activeTab, setActiveTab] = useState<'posts' | 'videos' | 'saved'>('posts');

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
                {levelStats && (
                  <LevelBadge level={levelStats.currentLevel} size="md" />
                )}
              </div>
              <button type="button" aria-label="Open settings" className="settings-btn" onClick={() => setLocation("/settings")}>
                <Settings size={20} />
              </button>
            </div>
            
            <div className="mb-2 flex flex-wrap items-center gap-2">
              {currentMode && <ModeIndicator mode={currentMode.currentMode} size="md" />}
              {livenessStatus?.isVerified && <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300/30 bg-emerald-400/10 px-2.5 py-1 text-xs font-semibold text-emerald-200" title="Human presence verified"><ShieldCheck size={14} /> Human verified</span>}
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
                  <a key={i} href={link.url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold">🔗 {link.title}</a>
                ))}
              </div>
            ) : null; })()}

            <div className="mb-4"><ModeStatistics userId={user.id} currentMode={currentMode?.currentMode ?? "social"} /></div>
            <div className="profile-stats">
              <div className="stat"><span className="stat-value">{currentMode?.currentMode === "creator" ? (userStats?.videosCount ?? 0) : (userStats?.postsCount ?? user.posts)}</span><span className="stat-label">{currentMode?.currentMode === "creator" ? "Videos" : "Posts"}</span></div>
              <div className="stat"><span className="stat-value">{(currentMode?.currentMode === "creator" ? (currentMode?.statistics?.subscribers ?? 0) : (userStats?.followersCount ?? user.followers)).toLocaleString()}</span><span className="stat-label">{currentMode?.currentMode === "creator" ? "Subscribers" : "Followers"}</span></div>
              <div className="stat"><span className="stat-value">{(currentMode?.currentMode === "creator" ? (currentMode?.statistics?.totalViews ?? userStats?.lifetimeViews ?? 0) : (userStats?.followingCount ?? user.following)).toLocaleString()}</span><span className="stat-label">{currentMode?.currentMode === "creator" ? "Views" : "Following"}</span></div>
            </div>
            {userStats && <div className="mt-3 grid gap-2 text-xs text-slate-400 sm:grid-cols-3"><span>Joined {userStats.joinedAt ? new Date(userStats.joinedAt).toLocaleDateString() : "—"}</span><span>{userStats.videosCount.toLocaleString()} video uploads</span><span>{userStats.lifetimeViews.toLocaleString()} lifetime views</span></div>}
            {kycStatus && <div className="mt-4 rounded-xl border border-amber-300/20 bg-amber-300/5 px-3 py-2 text-xs text-slate-300"><span className="font-semibold text-amber-200">Identity verification:</span> {kycStatus.status === "approved" ? "Approved" : kycStatus.status === "pending" ? "Under review" : kycStatus.status === "rejected" ? "Needs resubmission" : "Not submitted"}. KYC is only used for monetization and payouts.</div>}
            
            <div className="profile-actions">
              {currentMode && (
                <DualModeButton
                  targetUserId={user.id}
                  currentMode={currentMode.currentMode}
                />
              )}
              <button type="button" className="action-btn secondary" onClick={() => setLocation("/messages")}>
                <MessageCircle size={18} /> Message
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
              <button type="button" onClick={() => setLocation("/offline-videos")} className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium hover:bg-white/10"><Download size={20} /> Downloads<span className="ml-auto text-xs text-slate-400">Offline videos</span></button>
              <button type="button" onClick={() => setLocation("/watch-later")} className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium hover:bg-white/10"><Clock3 size={20} /> Watch Later</button>
            </div>

            {currentMode?.currentMode === "social" && <div className="mt-4 rounded-xl border border-purple-300/20 bg-purple-500/5 p-3"><p className="text-xs font-semibold uppercase tracking-wider text-purple-200">Followers</p><div className="mt-2 flex flex-wrap gap-2">{followersPreview?.followers.map((person) => <span key={person.id} className="rounded-full bg-white/10 px-2.5 py-1 text-xs text-slate-200">{person.name || "Community member"}</span>)}{followersPreview?.followers.length === 0 && <span className="text-xs text-slate-400">Your follower list will appear here.</span>}</div></div>}
            {currentMode?.currentMode === "creator" && <div className="mt-4 rounded-xl border border-rose-300/20 bg-rose-500/5 p-3"><p className="text-xs font-semibold uppercase tracking-wider text-rose-200">Subscribers</p><div className="mt-2 flex flex-wrap gap-2">{subscribersPreview?.subscribers.map((person) => <span key={person.id} className="rounded-full bg-white/10 px-2.5 py-1 text-xs text-slate-200">{person.name || "Subscriber"}</span>)}{subscribersPreview?.subscribers.length === 0 && <span className="text-xs text-slate-400">Your subscriber list will appear here.</span>}</div></div>}

            {levelStats && (
              <div className="mt-4">
                <LevelProgressBar
                  currentLevel={levelStats.currentLevel}
                  followers={levelStats.totalFollowers}
                  showDetails={true}
                />
              </div>
            )}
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

      {/* Level Info */}
      {levelStats && (
        <div className="level-info-section">
          <div className="level-badge-large">
            <LevelBadge 
              level={levelStats.currentLevel} 
              size="lg" 
              showDescription={true}
              followers={levelStats.totalFollowers}
            />
          </div>
        </div>
      )}

      {/* Posts Grid */}
      {activeTab === 'posts' && (
        <div className="posts-grid">
          {posts.length === 0 && (
            <div className="empty-state">
              <p>No posts yet</p>
              <button type="button" onClick={() => setLocation("/feed")} className="mt-3 rounded-full bg-[#0866ff] px-5 py-2 text-sm font-semibold text-white">Create your first post</button>
            </div>
          )}
          {posts.map((post) => (
            <div key={post.id} className="post-thumbnail">
              <div className="post-image">{post.image}</div>
              <div className="post-overlay">
                <div className="post-stats">
                  <span>❤️ {post.likes.toLocaleString()}</span>
                  <span>💬 {post.comments}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Videos Tab */}
      {activeTab === 'videos' && (
        <div className="posts-grid">
          <div className="empty-state">
            <p>🎬 No videos yet</p>
          </div>
        </div>
      )}

      {/* Saved Tab */}
      {activeTab === 'saved' && (
        <div className="posts-grid">
          <div className="empty-state">
            <p>🔖 No saved posts yet</p>
          </div>
        </div>
      )}
    </div>
  );
}
