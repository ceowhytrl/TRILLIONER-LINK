import React, { useState } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { getModerationToastMessage } from "@/lib/moderationFeedback";
import { appendListItem, removeListItem } from "@/lib/optimisticCache";
import { ModerationAppealDialog } from "@/components/ModerationAppealDialog";
import { Loader } from "lucide-react";
import AdCard from "@/components/memberships/AdCard";
import { profilePath } from "@/lib/profileLink";
import "./Feed.css";

function PostComments({ postId }: { postId: number }) {
  const { user: viewer } = useAuth();
  const [, setLocation] = useLocation();
  const utils = trpc.useUtils();
  const [text, setText] = useState("");
  const commentsQuery = trpc.comments.getPostComments.useQuery({ postId, limit: 50 }, { retry: false });
  const createComment = trpc.comments.createComment.useMutation({
    onSuccess: () => { setText(""); utils.comments.getPostComments.invalidate({ postId }); utils.feed.getFeed.invalidate(); },
    onError: (e) => toast.error(e.message || "Could not post comment"),
  });
  return (
    <div style={{ padding: "8px 16px 16px", display: "grid", gap: 8 }}>
      {commentsQuery.isLoading ? <p>Loading comments…</p>
        : (commentsQuery.data ?? []).length === 0 ? <p style={{ opacity: 0.7 }}>No comments yet. Be the first!</p>
        : commentsQuery.data!.map((c) => (
          <div key={c.id} style={{ background: "rgba(127,127,127,0.12)", borderRadius: 10, padding: "8px 12px" }}>
            <p style={{ margin: 0, fontWeight: 600, fontSize: 13 }}><button type="button" aria-label="View commenter profile" onClick={() => setLocation(profilePath({ id: c.userId, handle: c.authorHandle }, viewer?.id))} style={{ cursor: "pointer", textAlign: "left", font: "inherit", color: "inherit" }}>{c.authorAvatar ? <img src={c.authorAvatar} alt="" style={{ width: 20, height: 20, borderRadius: "50%", verticalAlign: -4, marginRight: 6, objectFit: "cover" }} /> : <span style={{ display: "inline-grid", placeItems: "center", width: 20, height: 20, borderRadius: "50%", background: "#0866ff", color: "#fff", fontSize: 11, verticalAlign: -4, marginRight: 6 }}>{(c.authorName || "?").charAt(0).toUpperCase()}</span>}{c.authorName || (c.authorHandle ? `@${c.authorHandle}` : `User #${c.userId}`)}{c.authorHandle && c.authorName ? <span style={{ opacity: 0.6, fontWeight: 400 }}> @{c.authorHandle}</span> : null}{c.memberTierName ? <span title={`Channel member: ${c.memberTierName}`} style={{ marginLeft: 6, padding: "1px 7px", borderRadius: 999, background: "rgba(62,166,255,0.15)", color: "#3ea6ff", fontSize: 11, fontWeight: 700 }}>Member · {c.memberTierName}</span> : null}</button></p>
            <p style={{ margin: 0 }}>{c.content}</p>
            <p style={{ margin: 0, fontSize: 12, opacity: 0.6 }}>{new Date(c.createdAt).toLocaleString()}</p>
          </div>
        ))}
      <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) createComment.mutate({ postId, content: text.trim() }); }} style={{ display: "flex", gap: 8 }}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Write a comment…" maxLength={1000} style={{ flex: 1, minWidth: 0, padding: "8px 12px", borderRadius: 999 }} />
        <button type="submit" className="post-btn" disabled={!text.trim() || createComment.isPending}>Post</button>
      </form>
    </div>
  );
}

export default function Feed() {
  const { user, isAuthenticated } = useAuth();
  const [, setLocation] = useLocation();
  const [newPost, setNewPost] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [appealOpen, setAppealOpen] = useState(false);
  const [selectedCollectionId, setSelectedCollectionId] = useState<number | undefined>();
  const [openCommentsId, setOpenCommentsId] = useState<number | null>(null);
  const [openMenuId, setOpenMenuId] = useState<number | null>(null);
  const [searchText, setSearchText] = useState("");
  const utils = trpc.useUtils();

  // Fetch feed posts
  const { data: feedData, isLoading: feedLoading } = trpc.feed.getFeed.useQuery({ limit: 20, offset: 0 }, { enabled: isAuthenticated });
  // Sponsored cards: real paid campaigns only; empty for Premium / no campaigns.
  const feedAds = trpc.ads.serveAds.useQuery({ placement: "feed", limit: 4 }, { enabled: isAuthenticated, retry: false, staleTime: 60_000, refetchOnWindowFocus: false });
  const { data: userCollections } = trpc.collections.getUserCollections.useQuery({ userId: user?.id ?? 0 }, { enabled: isAuthenticated && Boolean(user?.id) });
  const activeCollectionId = selectedCollectionId ?? userCollections?.[0]?.id;
  const { data: savedItems } = trpc.collections.getCollectionItems.useQuery({ collectionId: activeCollectionId ?? 0 }, { enabled: Boolean(activeCollectionId) });

  // Create post mutation
  const createPostMutation = trpc.feed.createPost.useMutation({
    onSuccess: () => {
      setNewPost("");
      setImageUrl("");
      utils.feed.getFeed.invalidate();
    },
  });

  const updateLikeCache = (postId: number, delta: number) => {
    utils.feed.getFeed.setData({ limit: 20, offset: 0 }, (current) => {
      if (!current) return current;
      return {
        ...current,
        posts: current.posts.map((post) => post.id === postId ? { ...post, likes: Math.max(0, post.likes + delta) } : post),
      };
    });
  };

  // Like/unlike mutations update the visible list immediately and roll back if the server rejects.
  const likePostMutation = trpc.feed.likePost.useMutation({
    onMutate: async ({ postId }) => {
      await utils.feed.getFeed.cancel({ limit: 20, offset: 0 });
      const previous = utils.feed.getFeed.getData({ limit: 20, offset: 0 });
      updateLikeCache(postId, 1);
      return { previous };
    },
    onError: (_error, _input, context) => {
      if (context?.previous) utils.feed.getFeed.setData({ limit: 20, offset: 0 }, context.previous);
      toast.error("Could not like this post. Please try again.");
    },
    onSettled: () => { void utils.feed.getFeed.invalidate({ limit: 20, offset: 0 }); },
  });

  const unlikePostMutation = trpc.feed.unlikePost.useMutation({
    onMutate: async ({ postId }) => {
      await utils.feed.getFeed.cancel({ limit: 20, offset: 0 });
      const previous = utils.feed.getFeed.getData({ limit: 20, offset: 0 });
      updateLikeCache(postId, -1);
      return { previous };
    },
    onError: (_error, _input, context) => {
      if (context?.previous) utils.feed.getFeed.setData({ limit: 20, offset: 0 }, context.previous);
      toast.error("Could not remove your like. Please try again.");
    },
    onSettled: () => { void utils.feed.getFeed.invalidate({ limit: 20, offset: 0 }); },
  });
  const savePostMutation = trpc.collections.saveItem.useMutation({
    onMutate: async ({ collectionId, postId }) => {
      const input = { collectionId };
      await utils.collections.getCollectionItems.cancel(input);
      const previous = utils.collections.getCollectionItems.getData(input);
      const optimisticItem = { id: -Date.now(), collectionId, postId: postId ?? null, videoId: null, reelId: null, savedAt: new Date() };
      utils.collections.getCollectionItems.setData(input, (current) => appendListItem(current, optimisticItem));
      return { previous, input };
    },
    onError: (_error, _input, context) => { if (context?.previous) utils.collections.getCollectionItems.setData(context.input, context.previous); },
    onSettled: (_data, _error, input) => { void utils.collections.getCollectionItems.invalidate({ collectionId: input.collectionId }); },
  });
  const removeSavedItemMutation = trpc.collections.removeItem.useMutation({
    onMutate: async ({ itemId }) => {
      if (!activeCollectionId) return undefined;
      const input = { collectionId: activeCollectionId };
      await utils.collections.getCollectionItems.cancel(input);
      const previous = utils.collections.getCollectionItems.getData(input);
      utils.collections.getCollectionItems.setData(input, (current) => removeListItem(current, itemId));
      return { previous, input };
    },
    onError: (_error, _input, context) => { if (context?.previous) utils.collections.getCollectionItems.setData(context.input, context.previous); },
    onSettled: () => { if (activeCollectionId) void utils.collections.getCollectionItems.invalidate({ collectionId: activeCollectionId }); },
  });



  if (!isAuthenticated) {
    return (
      <div className="feed-container flex items-center justify-center bg-background px-4 text-foreground" style={{ paddingBottom: 0 }}>
        <div className="w-full max-w-sm rounded-3xl border border-border bg-card p-8 text-center shadow-sm">
          <p className="whitespace-nowrap text-xl font-extrabold tracking-tight sm:text-2xl">TRILLIONER<span className="text-[#0866ff]"> LINK</span></p>
          <h1 className="mt-6 text-lg font-semibold">Welcome to your feed</h1>
          <p className="mt-2 text-sm text-muted-foreground">Sign in to see posts from people you follow and share what is on your mind.</p>
          <Button onClick={() => setLocation("/login")} className="mt-6 w-full">Sign in</Button>
        </div>
      </div>
    );
  }

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPost.trim()) return;

    try {
      await createPostMutation.mutateAsync({
        content: newPost,
        imageUrl: imageUrl || undefined,
      });
    } catch (error) {
      const moderationMessage = getModerationToastMessage(error);
      if (moderationMessage) toast.error(moderationMessage, { action: { label: "Appeal", onClick: () => setAppealOpen(true) } });
      else toast.error("We could not publish your post. Please try again.");
      console.error("Failed to create post:", error);
    }
  };

  const handleSavePost = async (postId: number) => {
    if (!activeCollectionId) { toast.info("Create a collection first, then save posts into it.", { action: { label: "Create collection", onClick: () => setLocation("/collections") } }); return; }
    const existing = savedItems?.find((item) => item.postId === postId);
    try {
      if (existing) { await removeSavedItemMutation.mutateAsync({ itemId: existing.id }); toast.success("Post removed from your collection."); }
      else { const result = await savePostMutation.mutateAsync({ collectionId: activeCollectionId, postId }); toast.success(result.duplicate ? "Post is already saved in this collection." : "Post saved to your collection."); }
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not update the saved post."); }
  };

  const handleLike = async (postId: number, isLiked: boolean) => {
    try {
      if (isLiked) {
        await unlikePostMutation.mutateAsync({ postId });
      } else {
        await likePostMutation.mutateAsync({ postId });
      }
    } catch (error) {
      console.error("Failed to like post:", error);
    }
  };

  const sharePost = async (post: { id: number; content: string }) => {
    const url = `${window.location.origin}/feed?post=${post.id}`;
    try {
      if (navigator.share) await navigator.share({ title: "TRILLIONER LINK post", text: post.content.slice(0, 120), url });
      else { await navigator.clipboard.writeText(url); toast.success("Post link copied"); }
    } catch { /* share sheet closed */ }
  };
  const copyPostLink = async (postId: number) => {
    try { await navigator.clipboard.writeText(`${window.location.origin}/feed?post=${postId}`); toast.success("Post link copied"); }
    catch { toast.error("Could not copy link"); }
    setOpenMenuId(null);
  };

  const posts = feedData?.posts || [];
  const showComposer = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("create") === "1";

  return (
    <div className="feed-container">
      {/* YouTube-style search bar */}
      <header className="sticky top-0 z-20 mb-4 flex w-full min-w-0 items-center gap-2 bg-background/95 px-4 py-3 backdrop-blur sm:gap-3">
        <span className="min-w-0 shrink truncate whitespace-nowrap text-base font-extrabold tracking-tight sm:text-lg">TRILLIONER<span className="text-[#0866ff]"> LINK</span></span>
        <form className="flex min-w-0 flex-1" onSubmit={(e) => { e.preventDefault(); if (searchText.trim()) setLocation(`/explore?q=${encodeURIComponent(searchText.trim())}`); }}>
          <input value={searchText} onChange={(e) => setSearchText(e.target.value)} placeholder="Search" aria-label="Search" className="min-w-0 flex-1 rounded-l-full border border-border bg-card px-3 py-2.5 outline-none focus:border-[#0866ff] sm:px-4" />
          <button type="submit" aria-label="Search" className="shrink-0 rounded-r-full border border-l-0 border-border bg-muted px-4 text-lg sm:px-5">⌕</button>
        </form>
      </header>
      {/* Create Post Section (opened from + Create post) */}
      {showComposer && (
      <div className="create-post-section">
        <form onSubmit={handleCreatePost} className="create-post-form">
          <div className="flex items-center gap-3">
            <button type="button" aria-label="Open profile" onClick={() => setLocation("/profile")} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#0866ff] text-sm font-bold text-white">
              {(user?.name || user?.email || "T").trim().charAt(0).toUpperCase()}
            </button>
            <textarea
              className="post-input flex-1 !rounded-full !py-2.5"
              placeholder="What's on your mind?"
              value={newPost}
              onChange={(e) => setNewPost(e.target.value)}
              rows={1}
            />
          </div>
          {imageUrl !== "" && (
            <input
              type="text"
              className="post-input"
              placeholder="Image URL"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
            />
          )}
          <div className="post-actions">
            <div className="post-tools">
              <button type="button" className="tool-btn" title="Photo" onClick={() => setImageUrl(imageUrl === "" ? " " : "")}>🖼️ Photo</button>
              <button type="button" className="tool-btn" title="Video" onClick={() => setLocation("/creator-dashboard?tab=upload")}>🎥 Video</button>
              <button type="button" className="tool-btn" title="Feeling" onClick={() => setNewPost((value) => `${value} 😊`)}>😊 Feeling</button>
            </div>
            <button type="submit" className="post-btn" disabled={!newPost.trim() || createPostMutation.isPending}>
              {createPostMutation.isPending ? (<><Loader size={16} className="inline animate-spin mr-2" />Posting...</>) : "Post"}
            </button>
          </div>
        </form>
      </div>
      )}

      {/* Posts Feed */}
      <div className="posts-feed">
        {feedLoading ? (
          <div className="loading">
            <Loader className="animate-spin" size={32} />
            <p>Loading posts...</p>
          </div>
        ) : posts.length === 0 ? (
          <div className="empty-state">
            <p>No posts yet. Be the first to share something!</p>
          </div>
        ) : (
          posts.map((post, postIndex) => (
            <React.Fragment key={post.id}>
            <div className="post-card">
              {/* Post Header */}
              <div className="post-header">
                <button type="button" aria-label="View author profile" onClick={() => setLocation(profilePath({ id: post.userId, handle: post.authorHandle }, user?.id))} className="post-author cursor-pointer text-left">
                  <div className="author-avatar overflow-hidden">
                    {post.authorAvatar
                      ? <img src={post.authorAvatar} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "50%" }} />
                      : (post.authorName || post.authorHandle || "?").trim().charAt(0).toUpperCase()}
                  </div>
                  <div className="author-info">
                    <p className="author-name">{post.authorName || (post.authorHandle ? `@${post.authorHandle}` : `User #${post.userId}`)}</p>
                    <p className="post-time">
                      {new Date(post.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                </button>
                <div style={{ position: "relative" }}>
                  <button className="post-menu" title="More options" aria-label="More options" onClick={() => setOpenMenuId(openMenuId === post.id ? null : post.id)}>⋯</button>
                  {openMenuId === post.id && (
                    <div style={{ position: "absolute", right: 0, top: "100%", zIndex: 10, background: "var(--card, #242526)", border: "1px solid rgba(127,127,127,0.3)", borderRadius: 10, padding: 6, display: "grid", minWidth: 160, boxShadow: "0 8px 24px rgba(0,0,0,0.35)" }}>
                      <button type="button" style={{ textAlign: "left", padding: "8px 10px" }} onClick={() => void copyPostLink(post.id)}>Copy link</button>
                      <button type="button" style={{ textAlign: "left", padding: "8px 10px" }} onClick={() => { setOpenMenuId(null); void handleSavePost(post.id); }}>Save post</button>
                      <button type="button" style={{ textAlign: "left", padding: "8px 10px" }} onClick={() => { setOpenMenuId(null); void sharePost(post); }}>Share</button>
                    </div>
                  )}
                </div>
              </div>

              {/* Post Content */}
              <div className="post-content">
                <p>{post.content}</p>
              </div>

              {/* Post Image */}
              {post.imageUrl && (
                <div className="post-image">
                  <img src={post.imageUrl} alt="Post content" />
                </div>
              )}

              {/* Post Stats */}
              <div className="post-stats">
                <span>❤️ {post.likes} likes</span>
                <span>💬 {post.comments} comments</span>
                <span>↗️ {post.shares} shares</span>
              </div>

              {/* Post Actions */}
              {userCollections && userCollections.length > 0 && <label className="mb-2 flex items-center gap-2 text-xs text-muted-foreground">Save to <select value={activeCollectionId ?? ""} onChange={(event) => setSelectedCollectionId(Number(event.target.value))} className="rounded border border-border bg-background px-2 py-1 text-xs text-foreground"><option value="" disabled>Select collection</option>{userCollections.map((collection) => <option key={collection.id} value={collection.id}>{collection.name}</option>)}</select></label>}
              <div className="post-actions-bar">
                <button
                  className={`action-btn ${post.likes > 0 ? "liked" : ""}`}
                  onClick={() => handleLike(post.id, post.likes > 0)}
                  disabled={likePostMutation.isPending || unlikePostMutation.isPending}
                >
                  ❤️ Like
                </button>
                <button className="action-btn" onClick={() => setOpenCommentsId(openCommentsId === post.id ? null : post.id)}>💬 Comment</button>
                <button className="action-btn" onClick={() => void handleSavePost(post.id)} disabled={savePostMutation.isPending || removeSavedItemMutation.isPending}>{savedItems?.some((item) => item.postId === post.id) ? "🔖 Saved" : "🔖 Save"}</button>
                <button className="action-btn" onClick={() => void sharePost(post)}>↗️ Share</button>
              </div>
              {openCommentsId === post.id && <PostComments postId={post.id} />}
            </div>
            {(postIndex + 1) % 5 === 0 && feedAds.data?.ads[Math.floor(postIndex / 5)] && (
              <AdCard ad={feedAds.data.ads[Math.floor(postIndex / 5)]} placement="feed" />
            )}
            </React.Fragment>
          ))
        )}
      </div>

      <div className="feed-bottom-padding"></div>
      <ModerationAppealDialog open={appealOpen} onOpenChange={setAppealOpen} contentType="post" content={newPost} mediaUrl={imageUrl || undefined} mediaType={imageUrl ? "image" : undefined} />
    </div>
  );
}
