import React, { useState } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Radio, MessageCircle, Share2 } from "lucide-react";
import { HlsVideoPlayer } from "@/components/HlsVideoPlayer";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import "./LiveStreaming.css";

export default function LiveStreaming() {
  const { isAuthenticated, user } = useAuth();
  const utils = trpc.useUtils();
  const streamsQuery = trpc.liveStream.getActiveLiveStreams.useQuery({ limit: 20, offset: 0 }, { retry: false, refetchInterval: 30_000 });
  const streamingStatus = trpc.liveStream.getStreamingStatus.useQuery(undefined, { retry: false, staleTime: 60_000 });
  const streamingConfigured = streamingStatus.data?.configured ?? true;
  const activeStreams = streamsQuery.data?.streams ?? [];
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selectedStream = activeStreams.find((s) => s.id === selectedId) ?? null;
  const [messageInput, setMessageInput] = useState("");
  const [streamTitle, setStreamTitle] = useState("");
  const [myStream, setMyStream] = useState<{ streamId: string; rtmpUrl: string } | null>(null);

  const chatQuery = trpc.liveStream.getStreamChatMessages.useQuery(
    { streamId: selectedId ?? "", limit: 50, offset: 0 },
    { enabled: !!selectedId, retry: false, refetchInterval: 5_000 },
  );
  const sendChat = trpc.liveStream.sendStreamChatMessage.useMutation({
    onSuccess: () => { if (selectedId) utils.liveStream.getStreamChatMessages.invalidate({ streamId: selectedId }); },
    onError: (e) => toast.error(e.message || "Could not send message"),
  });
  const startStream = trpc.liveStream.startLiveStream.useMutation({
    onSuccess: (data) => { setMyStream({ streamId: data.streamId, rtmpUrl: data.rtmpUrl }); toast.success("Stream created. Point your encoder at the RTMP URL to go live."); },
    onError: (e) => toast.error(e.message || "Could not start stream"),
  });
  const endStream = trpc.liveStream.endLiveStream.useMutation({
    onSuccess: () => { setMyStream(null); setStreamTitle(""); utils.liveStream.getActiveLiveStreams.invalidate(); },
    onError: (e) => toast.error(e.message || "Could not end stream"),
  });
  const [followedCreators, setFollowedCreators] = useState<Set<number>>(new Set());
  const setCreatorFollowed = (id: number, value: boolean) => setFollowedCreators((prev) => { const next = new Set(prev); if (value) next.add(id); else next.delete(id); return next; });
  const followMutation = trpc.dualMode.followUser.useMutation({
    onError: (e, vars) => { setCreatorFollowed(vars.targetUserId, false); toast.error(e.message || "Could not follow"); },
  });
  const unfollowMutation = trpc.dualMode.unfollowUser.useMutation({
    onError: (e, vars) => { setCreatorFollowed(vars.targetUserId, true); toast.error(e.message || "Could not unfollow"); },
  });
  const toggleFollowCreator = (targetUserId: number) => {
    const was = followedCreators.has(targetUserId);
    setCreatorFollowed(targetUserId, !was);
    if (was) unfollowMutation.mutate({ targetUserId }); else followMutation.mutate({ targetUserId });
  };

  const handleStartStream = () => {
    if (!streamTitle.trim()) { toast.error("Please enter a stream title"); return; }
    startStream.mutate({ title: streamTitle.trim() });
  };
  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageInput.trim() || !selectedId) return;
    sendChat.mutate({ streamId: selectedId, message: messageInput.trim(), username: user?.name || undefined });
    setMessageInput("");
  };
  const shareStream = async () => {
    if (!selectedStream) return;
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: selectedStream.title, url });
      else { await navigator.clipboard.writeText(url); toast.success("Link copied"); }
    } catch { /* share sheet closed */ }
  };

  if (streamsQuery.isLoading) return <div className="livestream-container"><div className="loading">Loading live streams...</div></div>;

  return (
    <div className="livestream-container">
      <div className="livestream-header">
        <h1><Radio size={28} /> Live Streaming</h1>
        {isAuthenticated && (myStream
          ? <Button className="stop-btn" onClick={() => endStream.mutate({ streamId: myStream.streamId })} disabled={endStream.isPending}>Stop Stream</Button>
          : <Button className="start-btn" onClick={handleStartStream} disabled={startStream.isPending || !streamingConfigured}>Go live</Button>)}
      </div>

      {isAuthenticated && !streamingConfigured && (
        <div className="start-stream-form">
          <div className="form-info" role="status">
            <p>Live streaming server is not connected yet, so going live is unavailable right now. You can still watch streams below when someone is live.</p>
          </div>
        </div>
      )}
      {isAuthenticated && streamingConfigured && !myStream && (
        <div className="start-stream-form">
          <div className="form-group">
            <label>Stream Title</label>
            <input type="text" value={streamTitle} onChange={(e) => setStreamTitle(e.target.value)} placeholder="Enter your stream title" maxLength={200} />
          </div>
        </div>
      )}
      {myStream && (
        <div className="start-stream-form">
          <div className="form-info">
            <p>Your stream is ready. Send video from your encoder (e.g. OBS) to:</p>
            <p style={{ wordBreak: "break-all" }}>{myStream.rtmpUrl}</p>
            <p>Keep this URL private — anyone with it can stream to your channel.</p>
          </div>
        </div>
      )}

      <div className="livestream-content">
        <div className="video-section">
          {selectedStream ? (
            <div className="video-player">
              <div className="player-placeholder">
                {selectedStream.hlsUrl
                  ? <HlsVideoPlayer src={selectedStream.hlsUrl} poster={selectedStream.thumbnail ?? undefined} title={selectedStream.title} />
                  : <p style={{ padding: 24 }}>Stream playback is not available yet.</p>}
                <div className="stream-info">
                  <span className="live-badge">● LIVE</span>
                  <span className="viewers">{selectedStream.viewerCount ?? 0} watching</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="no-stream-selected">
              <Radio size={64} />
              <p>{activeStreams.length === 0 ? "No one is live right now" : "Select a stream to watch"}</p>
            </div>
          )}

          {selectedStream && (
            <div className="stream-details">
              <div className="stream-header">
                <div className="creator-info">
                  {selectedStream.creatorAvatar && (
                    <img src={selectedStream.creatorAvatar} alt="" style={{ width: 40, height: 40, objectFit: "cover", borderRadius: "50%", marginRight: 10 }} />
                  )}
                  <div>
                    <h3>{selectedStream.creatorName || (selectedStream.creatorHandle ? `@${selectedStream.creatorHandle}` : `User #${selectedStream.userId}`)}</h3>
                    <p>{selectedStream.viewerCount ?? 0} viewers</p>
                  </div>
                </div>
                {isAuthenticated && selectedStream.userId !== user?.id && (
                  <Button className="follow-btn" aria-pressed={followedCreators.has(selectedStream.userId)} onClick={() => toggleFollowCreator(selectedStream.userId)}>{followedCreators.has(selectedStream.userId) ? "Following" : "Follow"}</Button>
                )}
              </div>
              <h2>{selectedStream.title}</h2>
              <p>{selectedStream.description}</p>
              <div className="stream-actions">
                <Button className="action-btn" onClick={() => void shareStream()}><Share2 size={20} /> Share</Button>
              </div>
            </div>
          )}
        </div>

        <div className="chat-section">
          <div className="chat-header"><h3><MessageCircle size={20} /> Live Chat</h3></div>
          <div className="chat-messages">
            {!selectedStream ? <div className="no-messages">Chat opens when you select a live stream.</div>
              : (chatQuery.data?.messages ?? []).length === 0 ? <div className="no-messages">No messages yet. Be the first to chat!</div>
              : chatQuery.data!.messages.map((msg) => (
                <div key={msg.id} className="chat-message">
                  <div className="message-content">
                    <span className="username">
                      {msg.senderAvatar && <img src={msg.senderAvatar} alt="" style={{ width: 20, height: 20, objectFit: "cover", borderRadius: "50%", verticalAlign: "middle", marginRight: 6 }} />}
                      {msg.senderName || msg.username || (msg.senderHandle ? `@${msg.senderHandle}` : msg.userId ? `User #${msg.userId}` : "Viewer")}
                    </span>
                    <p>{msg.message}</p>
                  </div>
                </div>
              ))}
          </div>
          {isAuthenticated && selectedStream && (
            <form onSubmit={handleSendMessage} className="chat-input-form">
              <input type="text" value={messageInput} onChange={(e) => setMessageInput(e.target.value)} placeholder="Send a message..." maxLength={500} />
              <Button type="submit" className="send-btn" disabled={!messageInput.trim() || sendChat.isPending}>Send</Button>
            </form>
          )}
        </div>
      </div>

      <div className="streams-list-section">
        <h2>Active Live Streams</h2>
        {activeStreams.length === 0 ? <div className="grid min-h-[30vh] place-items-center p-8 text-center"><p className="max-w-sm text-sm text-muted-foreground">No one is live right now. Check back later, or go live yourself.</p></div> : (
          <div className="streams-grid">
            {activeStreams.map((stream) => (
              <div key={stream.id} className={`stream-card ${selectedId === stream.id ? "active" : ""}`} onClick={() => setSelectedId(stream.id)}>
                <div className="stream-thumbnail">
                  {stream.thumbnail ? <img src={stream.thumbnail} alt={stream.title} /> : <div style={{ display: "grid", placeItems: "center", height: "100%" }}><Radio size={32} /></div>}
                  <div className="live-indicator">● LIVE</div>
                  <div className="viewers-badge">{stream.viewerCount ?? 0} watching</div>
                </div>
                <div className="stream-info-card">
                  <h4>{stream.title}</h4>
                  <p className="creator-name">
                    {stream.creatorAvatar && <img src={stream.creatorAvatar} alt="" style={{ width: 20, height: 20, objectFit: "cover", borderRadius: "50%", verticalAlign: "middle", marginRight: 6 }} />}
                    {stream.creatorName || (stream.creatorHandle ? `@${stream.creatorHandle}` : `User #${stream.userId}`)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
