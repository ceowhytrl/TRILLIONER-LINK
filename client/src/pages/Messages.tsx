import React, { useEffect, useState } from "react";
import { profilePath } from "@/lib/profileLink";
import { useAuth } from "@/_core/hooks/useAuth";
import { useWebSocket } from "@/hooks/useWebSocket";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { useLocation } from "wouter";
import { PenSquare } from "lucide-react";
import "./Messages.css";

export default function Messages() {
  const { user, isAuthenticated } = useAuth();
  const [, setLocation] = useLocation();
  const [selectedChatId, setSelectedChatId] = useState<number | null>(null);
  const [messageText, setMessageText] = useState("");
  const [search, setSearch] = useState("");
  const { isConnected, joinConversation, leaveConversation, markMessagesAsRead, sendMessage } = useWebSocket({ userId: user?.id });
  const utils = trpc.useUtils();
  const conversationsQuery = trpc.messages.getConversations.useQuery(undefined, { enabled: isAuthenticated, retry: false });
  const messagesQuery = trpc.messages.getMessages.useQuery(
    { conversationId: selectedChatId ?? 0, limit: 50 },
    { enabled: isAuthenticated && selectedChatId != null, retry: false },
  );
  const sendMutation = trpc.messages.sendMessage.useMutation({
    onSuccess: () => {
      if (selectedChatId != null) utils.messages.getMessages.invalidate({ conversationId: selectedChatId });
      utils.messages.getConversations.invalidate();
    },
  });

  useEffect(() => {
    if (selectedChatId == null || !isConnected) return;
    joinConversation(selectedChatId);
    markMessagesAsRead(selectedChatId, user?.id ?? 0);
    return () => leaveConversation(selectedChatId);
  }, [isConnected, joinConversation, leaveConversation, markMessagesAsRead, selectedChatId, user?.id]);

  if (!isAuthenticated) {
    return (
      <div className="messages-container">
        <div className="loading">
          <p>Please log in to view messages</p>
          <Button onClick={() => setLocation("/signup")} className="mt-4 bg-[#0866ff] text-white hover:bg-[#0756d6]">Sign In</Button>
        </div>
      </div>
    );
  }

  const chats = (conversationsQuery.data ?? []).map((c) => {
    const otherId = c.otherUserId ?? (c.participant1Id === user?.id ? c.participant2Id : c.participant1Id);
    const name = c.otherUserName || (c.otherUserHandle ? `@${c.otherUserHandle}` : `User #${otherId}`);
    return { id: c.id, otherId, name, avatar: c.otherUserAvatar ?? null, timestamp: c.lastMessageAt ? new Date(c.lastMessageAt).toLocaleDateString() : "" };
  }).filter((c) => c.name.toLowerCase().includes(search.trim().toLowerCase()));
  const selectedChat = chats.find((c) => c.id === selectedChatId) ?? null;
  const messages = [...(messagesQuery.data ?? [])].reverse();

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = messageText.trim();
    if (!text || selectedChatId == null || !user?.id) return;
    setMessageText("");
    try {
      await sendMutation.mutateAsync({ conversationId: selectedChatId, content: text });
      sendMessage(selectedChatId, text, user.id);
    } catch {
      setMessageText(text);
    }
  };

  return (
    <div className="messages-container">
      <div className="messages-wrapper">
        <div className="chat-list">
          <div className="chat-list-header">
            <h2>Messages</h2>
            <button className="new-chat-btn" title="New message" aria-label="New message" onClick={() => setLocation("/explore")}><PenSquare size={18} /></button>
          </div>
          <div className="chat-search">
            <input type="text" placeholder="Search chats..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <div className="chats">
            {conversationsQuery.isLoading ? (
              <p style={{ padding: 16 }}>Loading conversations…</p>
            ) : chats.length === 0 ? (
              <div className="grid min-h-[45vh] place-items-center p-6 text-center">
                <div>
                  <p className="font-semibold">No messages yet</p>
                  <p className="mt-1 text-sm text-muted-foreground">Find people to message from Explore.</p>
                  <Button className="mt-3 bg-[#0866ff] text-white hover:bg-[#0756d6]" onClick={() => setLocation("/explore")}>Find people</Button>
                </div>
              </div>
            ) : chats.map((chat) => (
              <div key={chat.id} className={`chat-item ${selectedChatId === chat.id ? "active" : ""}`} onClick={() => setSelectedChatId(chat.id)}>
                <button type="button" aria-label={`View ${chat.name} profile`} onClick={(e) => { e.stopPropagation(); setLocation(profilePath({ id: chat.otherId }, user?.id)); }} className="chat-avatar shrink-0 cursor-pointer overflow-hidden">{chat.avatar ? <img src={chat.avatar} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "50%" }} /> : chat.name.replace(/^@/, "").charAt(0).toUpperCase()}</button>
                <div className="chat-info"><p className="chat-name">{chat.name}</p></div>
                <div className="chat-meta"><p className="chat-time">{chat.timestamp}</p></div>
              </div>
            ))}
          </div>
        </div>

        <div className="chat-window">
          {selectedChat ? (
            <>
              <div className="chat-header">
                <div className="chat-header-info">
                  <button type="button" aria-label={`View ${selectedChat.name} profile`} onClick={() => setLocation(profilePath({ id: selectedChat.otherId }, user?.id))} className="chat-avatar shrink-0 cursor-pointer overflow-hidden">{selectedChat.avatar ? <img src={selectedChat.avatar} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "50%" }} /> : selectedChat.name.replace(/^@/, "").charAt(0).toUpperCase()}</button>
                  <button type="button" onClick={() => setLocation(profilePath({ id: selectedChat.otherId }, user?.id))} className="cursor-pointer text-left">
                    <p className="chat-name">{selectedChat.name}</p>
                    <p className="chat-status">{isConnected ? "Active now" : "Reconnecting…"}</p>
                  </button>
                </div>
              </div>
              <div className="messages-list">
                {messagesQuery.isLoading ? <p style={{ padding: 16 }}>Loading messages…</p>
                  : messages.length === 0 ? <div className="grid min-h-[40vh] place-items-center p-6 text-center"><p className="text-sm text-muted-foreground">No messages yet. Say hello!</p></div>
                  : messages.map((msg) => (
                    <div key={msg.id} className={`message ${msg.senderId === user?.id ? "own" : "other"}`}>
                      <div className="message-bubble">
                        {msg.senderId !== user?.id && (msg.senderName || msg.senderHandle) && (
                          <p className="message-sender" style={{ margin: 0, fontSize: 12, fontWeight: 600 }}>{msg.senderName || `@${msg.senderHandle}`}</p>
                        )}
                        <p className="message-text">{msg.content}</p>
                        <p className="message-time">{new Date(msg.createdAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</p>
                      </div>
                    </div>
                  ))}
              </div>
              <form onSubmit={handleSendMessage} className="message-input-form">
                <input type="text" className="message-input" placeholder="Type a message..." value={messageText} onChange={(e) => setMessageText(e.target.value)} />
                <button type="submit" className="send-btn" title="Send" disabled={!messageText.trim() || sendMutation.isPending}>➤</button>
              </form>
            </>
          ) : (
            <div className="no-chat-selected"><p>{chats.length === 0 ? "No messages yet" : "Select a chat to start messaging"}</p></div>
          )}
        </div>
      </div>
      <div className="messages-bottom-padding"></div>
    </div>
  );
}
