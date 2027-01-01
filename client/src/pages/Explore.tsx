import React, { useEffect, useRef, useState } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { Loader } from "lucide-react";
import { toast } from "sonner";
import { profilePath } from "@/lib/profileLink";
import "./Explore.css";

export default function Explore() {
  const { user: viewer, isAuthenticated } = useAuth();
  const [, setLocation] = useLocation();
  const [searchQuery, setSearchQuery] = useState(() => typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("q") ?? "" : "");
  const [activeTab, setActiveTab] = useState<"trending" | "suggested" | "categories">("trending");
  const [searchType, setSearchType] = useState<"all" | "users" | "posts" | "videos" | "hashtags">("all");

  // Fetch trending hashtags
  const { data: trendingData, isLoading: trendingLoading } = trpc.search.getTrendingHashtags.useQuery(
    { limit: 10 },
    { enabled: isAuthenticated }
  );

  // Search users
  const { data: usersData, isLoading: usersLoading } = trpc.search.searchUsers.useQuery({ query: searchQuery.trim(), limit: 20 }, { enabled: isAuthenticated && searchQuery.trim().length > 0 && !searchQuery.trim().startsWith("@") });
  const { data: postsData, isLoading: postsLoading, isError: postsError } = trpc.search.searchPosts.useQuery({ query: searchQuery.trim(), limit: 20 }, { enabled: isAuthenticated && searchQuery.trim().length > 0 && !searchQuery.trim().startsWith("@") });
  const { data: videosData, isLoading: videosLoading, isError: videosError } = trpc.search.searchVideos.useQuery({ query: searchQuery.trim(), limit: 20 }, { enabled: isAuthenticated && searchQuery.trim().length > 0 && !searchQuery.trim().startsWith("@") });

  const handleLookup = trpc.profileEdit.getByHandle.useQuery({ handle: searchQuery }, { enabled: isAuthenticated && searchQuery.trim().startsWith("@") && searchQuery.trim().length > 2, retry: false, staleTime: 30_000 });
  const handleMatch = handleLookup.data;

  // Search hashtags
  const { data: hashtagsData, isLoading: hashtagsLoading, isError: hashtagsError } = trpc.search.searchHashtags.useQuery({ query: searchQuery.trim(), limit: 20 }, { enabled: isAuthenticated && searchQuery.trim().length > 0 && !searchQuery.trim().startsWith("@") });
  const searchLoading = usersLoading || postsLoading || videosLoading || hashtagsLoading || handleLookup.isFetching;
  const searchError = postsError || videosError || hashtagsError;
  const searched = searchQuery.trim().length > 0;
  const [followedIds, setFollowedIds] = useState<Set<number>>(new Set());
  const touchedFollowIds = useRef<Set<number>>(new Set());
  // Seed from server isFollowing, without overwriting optimistic toggles.
  useEffect(() => {
    if (!usersData) return;
    setFollowedIds((prev) => {
      const next = new Set(prev);
      for (const user of usersData as any[]) {
        if (touchedFollowIds.current.has(user.id)) continue;
        if (user.isFollowing) next.add(user.id); else next.delete(user.id);
      }
      return next;
    });
  }, [usersData]);
  const revertFollow = (targetUserId: number, wasFollowing: boolean) => {
    setFollowedIds((prev) => { const next = new Set(prev); if (wasFollowing) next.add(targetUserId); else next.delete(targetUserId); return next; });
  };
  const followMutation = trpc.dualMode.followUser.useMutation({
    onError: (e, vars) => { revertFollow(vars.targetUserId, false); toast.error(e.message || "Could not follow"); },
  });
  const unfollowMutation = trpc.dualMode.unfollowUser.useMutation({
    onError: (e, vars) => { revertFollow(vars.targetUserId, true); toast.error(e.message || "Could not unfollow"); },
  });
  const toggleFollow = (targetUserId: number) => {
    const wasFollowing = followedIds.has(targetUserId);
    touchedFollowIds.current.add(targetUserId);
    // Instant UI like Facebook — server confirms in the background.
    revertFollow(targetUserId, !wasFollowing);
    if (wasFollowing) unfollowMutation.mutate({ targetUserId });
    else followMutation.mutate({ targetUserId });
  };

  if (!isAuthenticated) {
    return (
      <div className="explore-container flex items-center justify-center bg-background px-4 text-foreground" style={{ paddingBottom: 0 }}>
        <div className="w-full max-w-sm rounded-3xl border border-border bg-card p-8 text-center shadow-sm">
          <p className="whitespace-nowrap text-xl font-extrabold tracking-tight sm:text-2xl">TRILLIONER<span className="text-[#0866ff]"> LINK</span></p>
          <h1 className="mt-6 text-lg font-semibold">Discover people and ideas</h1>
          <p className="mt-2 text-sm text-muted-foreground">Sign in to explore trending topics, find creators, and see what everyone is talking about.</p>
          <Button onClick={() => setLocation("/login")} className="mt-6 w-full bg-[#0866ff] text-white hover:bg-[#0756d6]">Sign in</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="explore-container">
      {/* Search Bar */}
      <div className="explore-search">
        <input
          type="text"
          className="search-input"
          placeholder="Search posts, people, topics..."
          value={searchQuery}
          onChange={(e) => { const value = e.target.value; setSearchQuery(value); if (value.trim().startsWith("@")) setActiveTab("suggested"); }}
        />
        <button className="search-btn" title="Search" aria-label="Search" onClick={() => { const q = searchQuery.trim(); setSearchQuery(q); if (q.startsWith("@")) setActiveTab("suggested"); }}>
          🔍
        </button>
      </div>

      {/* Tabs */}
      <div className="explore-tabs">
        <button
          className={`tab ${activeTab === "trending" ? "active" : ""}`}
          onClick={() => setActiveTab("trending")}
        >
          Trending
        </button>
        <button
          className={`tab ${activeTab === "suggested" ? "active" : ""}`}
          onClick={() => setActiveTab("suggested")}
        >
          Suggested Users
        </button>
        <button
          className={`tab ${activeTab === "categories" ? "active" : ""}`}
          onClick={() => setActiveTab("categories")}
        >
          Categories
        </button>
      </div>

      {/* Exact public handle result */}
      {searchQuery.trim().startsWith("@") && <div className="mb-4 rounded-2xl border border-border bg-secondary p-4 text-foreground">{handleLookup.isFetching ? <p className="text-sm text-foreground">Finding that creator handle…</p> : handleMatch ? <button onClick={() => setLocation(`/@/${handleMatch.handle}`)} className="flex w-full items-center gap-3 text-left"><div className="grid h-12 w-12 place-items-center overflow-hidden rounded-2xl bg-[#0866ff] font-bold text-white">{handleMatch.profileImage ? <img src={handleMatch.profileImage} alt="" className="h-full w-full object-cover" /> : (handleMatch.name?.[0] ?? "?").toUpperCase()}</div><div><p className="font-semibold">{handleMatch.name || `@${handleMatch.handle}`}</p><p className="text-sm text-[#3ea6ff]">@{handleMatch.handle} · Open public profile</p></div></button> : <p className="text-sm text-muted-foreground">No public profile matches {searchQuery.trim()} yet.</p>}</div>}

      {searched && !searchQuery.trim().startsWith("@") && <section className="mb-6 rounded-2xl border border-border bg-secondary p-4 text-foreground"><div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#3ea6ff]">Advanced search</p><p className="mt-1 text-sm text-foreground">Results for “{searchQuery.trim()}”</p></div><select value={searchType} onChange={(event) => setSearchType(event.target.value as typeof searchType)} className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"><option value="all">All results</option><option value="users">People</option><option value="posts">Posts</option><option value="videos">Videos</option><option value="hashtags">Hashtags</option></select></div>{searchLoading ? <div className="mt-5 h-24 animate-pulse rounded-xl bg-secondary" aria-label="Loading search results" /> : searchError ? <p className="mt-5 text-sm text-rose-600 dark:text-rose-300">Search is temporarily unavailable. Please try again.</p> : <div className="mt-5 grid gap-3 sm:grid-cols-2"><div className={`${searchType !== "all" && searchType !== "users" ? "hidden" : ""} rounded-xl border border-border bg-muted p-4`}><p className="font-semibold">People</p><p className="mt-1 text-sm text-muted-foreground">{usersData?.length ?? 0} matches</p>{usersData?.slice(0, 3).map((item: any) => <button key={item.id} onClick={() => setLocation(profilePath(item, viewer?.id))} className="mt-3 block text-left text-sm text-[#3ea6ff] hover:text-foreground">{item.name || `User ${item.id}`}{item.handle ? ` · @${item.handle}` : ""}</button>)}</div><div className={`${searchType !== "all" && searchType !== "posts" ? "hidden" : ""} rounded-xl border border-border bg-muted p-4`}><p className="font-semibold">Posts</p><p className="mt-1 text-sm text-muted-foreground">{postsData?.length ?? 0} matches</p>{postsData?.slice(0, 3).map((item: any) => <button key={item.id} onClick={() => setLocation(`/feed?post=${item.id}`)} className="mt-3 block w-full rounded-lg border border-border p-3 text-left text-sm text-foreground hover:border-border"><span className="line-clamp-2">{item.content || item.text || "Post result"}</span><span className="mt-1 block text-xs text-muted-foreground">Open post</span></button>)}</div><div className={`${searchType !== "all" && searchType !== "videos" ? "hidden" : ""} rounded-xl border border-border bg-muted p-4`}><p className="font-semibold">Videos</p><p className="mt-1 text-sm text-muted-foreground">{videosData?.length ?? 0} matches</p>{videosData?.slice(0, 3).map((item: any) => <button key={item.id} onClick={() => setLocation(`/videos?video=${item.id}`)} className="mt-3 block w-full rounded-lg border border-border p-3 text-left text-sm text-foreground hover:border-border"><span className="line-clamp-2">{item.title || item.description || "Video result"}</span><span className="mt-1 block text-xs text-muted-foreground">Open video</span></button>)}</div><div className={`${searchType !== "all" && searchType !== "hashtags" ? "hidden" : ""} rounded-xl border border-border bg-muted p-4`}><p className="font-semibold">Hashtags</p><p className="mt-1 text-sm text-muted-foreground">{hashtagsData?.length ?? 0} matches</p>{hashtagsData?.slice(0, 3).map((item: any) => <p key={item.id} className="mt-3 text-sm text-[#3ea6ff]">#{item.name}</p>)}</div></div>}</section>}

      {/* Tab Content */}
      <div className="explore-content">
        {activeTab === "trending" && (
          <div className="trending-list">
            <h3>Trending Now</h3>
            {trendingLoading ? (
              <div style={{ textAlign: "center", padding: "20px" }}>
                <Loader className="animate-spin" size={24} />
              </div>
            ) : (
              (trendingData || []).map((topic: any) => (
                <div key={topic.id} className="trending-item">
                  <div className="trending-info">
                    <p className="trending-topic">#{topic.name}</p>
                    <p className="trending-posts">{topic.usageCount || 0} posts</p>
                  </div>
                  <button className="follow-btn" onClick={() => setSearchQuery(`#${topic.name}`)}>View</button>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === "suggested" && (
          <div className="suggested-list">
            <h3>Suggested Users</h3>
            {usersLoading ? (
              <div style={{ textAlign: "center", padding: "20px" }}>
                <Loader className="animate-spin" size={24} />
              </div>
            ) : searchQuery.length === 0 ? (
              <p style={{ color: "var(--muted-foreground)", textAlign: "center", padding: "20px" }}>
                Search for users
              </p>
            ) : (
              (usersData || []).map((user: any) => (
                <div key={user.id} className="suggested-item">
                  <button type="button" aria-label={`View ${user.name || "user"} profile`} onClick={() => setLocation(profilePath(user, viewer?.id))} className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left">
                  <div className="user-avatar shrink-0">{user.profileImage ? <img src={user.profileImage} alt="" className="h-full w-full rounded-full object-cover" /> : <span className="grid h-full w-full place-items-center rounded-full bg-[#0866ff] font-bold text-white">{(user.name?.[0] ?? "?").toUpperCase()}</span>}</div>
                  <div className="user-info">
                    <p className="user-name">{user.name}</p>
                    {user.handle && <p className="user-username">@{user.handle}</p>}
                    <p className="user-followers">{user.followers || 0} followers</p>
                  </div>
                  </button>
                  <button type="button" aria-pressed={followedIds.has(user.id)} className={`follow-btn ${followedIds.has(user.id) ? "following" : ""}`} onClick={() => toggleFollow(user.id)}>{followedIds.has(user.id) ? "Following" : "Follow"}</button>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === "categories" && (
          <div className="categories-list">
            <h3>Categories</h3>
            <div className="categories-grid">
              {hashtagsLoading ? (
                <div style={{ textAlign: "center", padding: "20px", gridColumn: "1/-1" }}>
                  <Loader className="animate-spin" size={24} />
                </div>
              ) : searchQuery.length === 0 ? (
                <p
                  style={{
                    color: "var(--muted-foreground)",
                    textAlign: "center",
                    padding: "20px",
                    gridColumn: "1/-1",
                  }}
                >
                  Search for hashtags
                </p>
              ) : (
                (hashtagsData || []).map((hashtag: any) => (
                  <div key={hashtag.id} className="category-card">
                    <div className="category-icon">#{hashtag.name.charAt(0).toUpperCase()}</div>
                    <p className="category-name">#{hashtag.name}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* Bottom padding for navigation */}
      <div className="explore-bottom-padding"></div>
    </div>
  );
}
