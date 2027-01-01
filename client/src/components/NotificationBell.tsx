import { Bell, CheckCheck, MessageCircle, ShieldCheck, Sparkles, UserPlus, X } from "lucide-react";
import { useCallback, useState } from "react";
import { useWebSocket } from "@/hooks/useWebSocket";
import { useLocation } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { useTranslation } from "@/hooks/useTranslation";

const categoryKeys = ["all", "subscriptions", "appeals", "verification", "social"] as const;
type Category = (typeof categoryKeys)[number];

function relativeTime(value: Date | string, nowLabel: string) {
  const seconds = Math.max(1, Math.floor((Date.now() - new Date(value).getTime()) / 1000));
  if (seconds < 60) return nowLabel;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h`;
  return `${Math.floor(seconds / 86400)}d`;
}

function NotificationIcon({ type }: { type: string }) {
  if (type === "verification_reminder") return <ShieldCheck className="h-4 w-4 text-[#3ea6ff]" />;
  if (type === "subscribe") return <UserPlus className="h-4 w-4 text-foreground" />;
  if (type === "appeal_result") return <Sparkles className="h-4 w-4 text-amber-600 dark:text-amber-300" />;
  if (type === "comment") return <MessageCircle className="h-4 w-4 text-[#3ea6ff]" />;
  return <Bell className="h-4 w-4 text-foreground" />;
}


interface NotificationTarget {
  type: string;
  postId: number | null;
  videoId: number | null;
  fromUserHandle?: string | null;
}

/** Where a notification click should land, based on its type and metadata. */
export function notificationDestination(item: NotificationTarget): string {
  if (item.type === "verification_reminder") return "/verification";
  if (item.type === "level_up") return "/level";
  if (item.type === "event_rsvp") return "/events";
  if (item.videoId) return `/videos?video=${item.videoId}`;
  if (item.postId) return `/feed?post=${item.postId}`;
  if ((item.type === "follow" || item.type === "subscribe" || item.type === "mention") && item.fromUserHandle) {
    return `/@${item.fromUserHandle.replace(/^@+/, "")}`;
  }
  if (item.type === "follow" || item.type === "subscribe") return "/explore";
  if (item.type === "like" || item.type === "comment" || item.type === "share" || item.type === "mention") return "/feed";
  return "/notifications";
}

export function NotificationBell() {
  const { isAuthenticated, user } = useAuth();
  const { t } = useTranslation();
  const [, setLocation] = useLocation();
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<Category>("all");
  const feed = trpc.notifications.getBellFeed.useQuery({ limit: 8, category }, { enabled: isAuthenticated, refetchInterval: 15_000, staleTime: 10_000, gcTime: 5 * 60_000, refetchOnWindowFocus: true });
  const handleKycStatus = useCallback(() => { void feed.refetch(); }, [feed.refetch]);
  useWebSocket({ userId: user?.id, onKycStatus: handleKycStatus });
  const markRead = trpc.notifications.markAsRead.useMutation({ onSuccess: () => void feed.refetch() });
  const markAll = trpc.notifications.markAllAsRead.useMutation({ onSuccess: () => void feed.refetch() });
  if (!isAuthenticated) return null;
  const notifications = feed.data ?? [];
  const unread = notifications.filter((item) => !item.isRead).length;
  return <div className="relative"><Button variant="ghost" aria-label={`${t("notifications.title")}${unread ? `, ${unread} unread` : ""}`} onClick={() => setOpen((value) => !value)} className="relative h-10 w-10 rounded-full bg-secondary p-0 text-foreground hover:bg-accent hover:text-foreground"><Bell className="h-5 w-5" />{unread > 0 && <span className="absolute -right-0.5 -top-0.5 grid min-h-5 min-w-5 place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">{unread > 9 ? "9+" : unread}</span>}</Button>{open && <div className="absolute right-0 top-12 z-50 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-border bg-background/95 text-foreground shadow-2xl backdrop-blur-xl"><div className="flex items-center justify-between border-b border-border px-4 py-3"><div><h2 className="font-semibold">{t("notifications.title")}</h2><p className="text-xs text-muted-foreground">{t("notifications.refreshHint")}</p></div><div className="flex items-center gap-1">{unread > 0 && <button onClick={() => markAll.mutate()} disabled={markAll.isPending} className="rounded-lg p-2 text-xs text-foreground hover:bg-accent" title={t("notifications.markAllRead")}><CheckCheck className="h-4 w-4" /></button>}<button onClick={() => setOpen(false)} className="rounded-lg p-2 text-muted-foreground hover:bg-accent hover:text-foreground" aria-label={t("notifications.close")}><X className="h-4 w-4" /></button></div></div><div className="flex gap-1 overflow-x-auto border-b border-border p-2">{categoryKeys.map((item) => <button key={item} onClick={() => setCategory(item)} className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs ${category === item ? "bg-[#0866ff] font-semibold text-white" : "text-muted-foreground hover:bg-accent hover:text-foreground"}`}>{t(`notifications.${item}`)}</button>)}</div><div className="max-h-96 overflow-auto">{feed.isLoading ? <div className="space-y-3 p-4">{[1, 2, 3].map((item) => <div key={item} className="h-12 animate-pulse rounded-lg bg-secondary" />)}</div> : notifications.length === 0 ? <div className="p-8 text-center text-sm text-muted-foreground"><Bell className="mx-auto mb-2 h-6 w-6 text-foreground" />{t("notifications.empty")}</div> : notifications.map((item) => <button key={item.id} onClick={() => { if (!item.isRead) markRead.mutate({ notificationId: item.id }); setOpen(false); setLocation(notificationDestination(item)); }} className={`flex w-full gap-3 border-b border-border p-4 text-left transition hover:bg-accent ${!item.isRead ? "bg-secondary" : ""}`}><span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-secondary"><NotificationIcon type={item.type} /></span><span className="min-w-0 flex-1"><span className="block text-sm text-foreground"><strong>{item.fromUserName ?? "TRILLIONER LINK"}</strong> {item.message}</span><span className="mt-1 block text-xs text-muted-foreground">{relativeTime(item.createdAt, t("notifications.now"))}</span></span>{!item.isRead && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-accent" />}</button>)}</div><button onClick={() => { setOpen(false); setLocation("/notifications"); }} className="w-full border-t border-border px-4 py-3 text-center text-sm font-medium text-foreground hover:bg-accent">{t("notifications.viewAll")}</button></div>}</div>;
}
