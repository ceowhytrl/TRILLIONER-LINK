import React, { useState } from 'react';
import { X, Plus } from 'lucide-react';
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { useLocation } from 'wouter';
import { profilePath } from '@/lib/profileLink';
import './Stories.css';

type StoryRow = { id: number; userId: number; mediaUrl: string; mediaType: 'image' | 'video'; caption: string | null; views: number; createdAt: Date | string; authorName?: string | null; authorHandle?: string | null; authorAvatar?: string | null };

export default function Stories() {
  const { user, isAuthenticated } = useAuth();
  const [, setLocation] = useLocation();
  const utils = trpc.useUtils();
  const followingQuery = trpc.stories.getFollowingStories.useQuery(undefined, { enabled: isAuthenticated, retry: false });
  const ownQuery = trpc.stories.getUserStories.useQuery({ userId: user?.id ?? 0 }, { enabled: isAuthenticated && !!user?.id, retry: false });
  const viewStory = trpc.stories.viewStory.useMutation();
  const createStory = trpc.stories.createStory.useMutation({
    onSuccess: () => { toast.success("Story added"); setShowAdd(false); setMediaUrl(""); setCaption(""); utils.stories.getUserStories.invalidate(); utils.stories.getFollowingStories.invalidate(); },
    onError: (e) => toast.error(e.message || "Could not add story"),
  });
  const [selectedStory, setSelectedStory] = useState<StoryRow | null>(null);
  const [storyProgress, setStoryProgress] = useState(0);
  const [showAdd, setShowAdd] = useState(false);
  const [mediaUrl, setMediaUrl] = useState("");
  const [caption, setCaption] = useState("");

  const seen = new Set<number>();
  const stories: StoryRow[] = [...(ownQuery.data ?? []), ...(followingQuery.data ?? [])]
    .filter((s) => (seen.has(s.id) ? false : (seen.add(s.id), true))) as StoryRow[];
  const loading = followingQuery.isLoading || ownQuery.isLoading;

  React.useEffect(() => {
    if (!selectedStory) return;
    const interval = setInterval(() => {
      setStoryProgress((prev) => {
        if (prev >= 100) {
          const nextIndex = stories.findIndex((s) => s.id === selectedStory.id) + 1;
          if (nextIndex < stories.length) { setSelectedStory(stories[nextIndex]); return 0; }
          setSelectedStory(null); return 0;
        }
        return prev + 2;
      });
    }, 50);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedStory]);

  const openStory = (story: StoryRow) => { setSelectedStory(story); setStoryProgress(0); viewStory.mutate({ storyId: story.id }); };
  const storyName = (story: StoryRow, ownLabel: string) =>
    story.userId === user?.id ? ownLabel : story.authorName || (story.authorHandle ? `@${story.authorHandle}` : `User #${story.userId}`);
  const submitStory = () => {
    const url = mediaUrl.trim();
    if (!/^https?:\/\//i.test(url)) { toast.error("Paste a valid image or video URL"); return; }
    createStory.mutate({ mediaUrl: url, mediaType: /\.(mp4|webm|mov)(\?|$)/i.test(url) ? "video" : "image", caption: caption.trim() || undefined });
  };

  return (
    <div className="stories-container">
      <div className="stories-header">
        <h1>Stories</h1>
      </div>

      {showAdd && (
        <div style={{ padding: 16, display: "grid", gap: 8 }}>
          <input value={mediaUrl} onChange={(e) => setMediaUrl(e.target.value)} placeholder="Image or video URL (https://…)" className="bg-secondary text-foreground placeholder:text-muted-foreground" style={{ padding: 10, borderRadius: 10 }} />
          <input value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Caption (optional)" maxLength={500} className="bg-secondary text-foreground placeholder:text-muted-foreground" style={{ padding: 10, borderRadius: 10 }} />
          <button className="upload-story-btn" onClick={submitStory} disabled={createStory.isPending}>{createStory.isPending ? "Adding…" : "Publish story"}</button>
        </div>
      )}

      {selectedStory && (
        <div className="story-viewer">
          <div className="story-progress-bar"><div className="story-progress-fill" style={{ width: `${storyProgress}%` }} /></div>
          <div className="story-header">
            <button type="button" aria-label="View story author profile" onClick={() => setLocation(profilePath({ id: selectedStory.userId, handle: selectedStory.authorHandle }, user?.id))} className="story-user-info cursor-pointer text-left">
              <span className="story-avatar overflow-hidden" style={{ borderRadius: "50%" }}>
                {selectedStory.authorAvatar
                  ? <img src={selectedStory.authorAvatar} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "50%" }} />
                  : storyName(selectedStory, "You").replace(/^@/, "").charAt(0).toUpperCase()}
              </span>
              <div>
                <p className="story-username">{storyName(selectedStory, "Your story")}</p>
                <p className="story-time">{new Date(selectedStory.createdAt).toLocaleString()}</p>
              </div>
            </button>
            <button className="story-close-btn" onClick={() => setSelectedStory(null)}><X size={24} /></button>
          </div>
          <div className="story-content">
            {selectedStory.mediaType === "video"
              ? <video src={selectedStory.mediaUrl} controls autoPlay playsInline style={{ maxWidth: "100%" }} />
              : <img src={selectedStory.mediaUrl} alt={selectedStory.caption ?? "Story"} style={{ maxWidth: "100%" }} />}
            {selectedStory.caption && <div className="story-caption">{selectedStory.caption}</div>}
          </div>
          <div className="story-footer"><span className="story-views">👁️ {selectedStory.views} views</span></div>
          <button className="story-prev-btn" onClick={() => { const i = stories.findIndex((s) => s.id === selectedStory.id) - 1; if (i >= 0) { setSelectedStory(stories[i]); setStoryProgress(0); } }}>‹</button>
          <button className="story-next-btn" onClick={() => { const i = stories.findIndex((s) => s.id === selectedStory.id) + 1; if (i < stories.length) { setSelectedStory(stories[i]); setStoryProgress(0); } }}>›</button>
        </div>
      )}

      <div className="stories-list">
        <div className="story-item add-story" onClick={() => isAuthenticated ? setShowAdd(true) : toast.error("Please log in to add a story")}>
          <div className="story-add-placeholder"><Plus size={32} /><p>Your Story</p></div>
        </div>
        {stories.map((story) => (
          <div key={story.id} className="story-item" onClick={() => openStory(story)}>
            <div className="story-avatar-large overflow-hidden">
              {story.authorAvatar
                ? <img src={story.authorAvatar} alt="" style={{ width: 72, height: 72, objectFit: "cover", borderRadius: "50%" }} />
                : storyName(story, "You").replace(/^@/, "").charAt(0).toUpperCase()}
            </div>
            <div className="story-border" />
            <p className="story-name">{storyName(story, "You")}</p>
          </div>
        ))}
      </div>

      <div className="stories-section">
        <h2>Recent Stories</h2>
        {loading ? <p style={{ padding: 16 }}>Loading stories…</p>
          : stories.length === 0 ? <div className="grid min-h-[40vh] place-items-center p-8 text-center"><p className="max-w-sm text-sm text-muted-foreground">No stories yet. Tap Your Story above to add your first story, or follow people to see theirs here.</p></div>
          : (
            <div className="stories-grid">
              {stories.map((story) => (
                <div key={story.id} className="story-card" onClick={() => openStory(story)}>
                  <div className="story-card-media">{story.mediaType === "video" ? "🎬" : <img src={story.mediaUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />}</div>
                  <div className="story-card-info">
                    <p className="story-card-username">{storyName(story, "Your story")}</p>
                    <p className="story-card-time">{new Date(story.createdAt).toLocaleString()}</p>
                  </div>
                  <span className="story-card-views">👁️ {story.views}</span>
                </div>
              ))}
            </div>
          )}
      </div>
    </div>
  );
}
