import { useState } from "react";
import { useLocation } from "wouter";
import { Clapperboard, FileText, Home, MessageCircle, Plus, Radio, Sparkles, Upload, X } from "lucide-react";
import { useAuth } from "@/_core/hooks/useAuth";

/**
 * Facebook/YouTube/TikTok-style bottom navigation with a prominent center
 * "+" create button. The + opens a create sheet: upload video, post,
 * story, or go live.
 */
export default function BottomNav() {
  const { user, isAuthenticated } = useAuth();
  const [location, setLocation] = useLocation();
  const [sheetOpen, setSheetOpen] = useState(false);

  if (!isAuthenticated || !user) return null;
  if (["/login", "/signup", "/verify", "/welcome", "/mode-selection"].includes(location)) return null;

  const go = (path: string) => {
    setSheetOpen(false);
    setLocation(path);
  };

  const item = (path: string, label: string, Icon: typeof Home) => (
    <button
      type="button"
      aria-label={label}
      onClick={() => go(path)}
      className={`flex flex-1 flex-col items-center gap-0.5 py-2.5 text-xs font-medium ${
        location === path ? "text-[#0866ff]" : "text-muted-foreground dark:text-foreground"
      }`}
    >
      <Icon className="h-7 w-7" />
      {label}
    </button>
  );

  return (
    <>
      <div className="h-24" aria-hidden="true" />
      {sheetOpen && (
        <div className="fixed inset-0 z-[70] bg-black/50" onClick={() => setSheetOpen(false)}>
          <div
            className="absolute inset-x-0 bottom-0 mx-auto max-w-md rounded-t-3xl bg-white p-4 pb-8 text-foreground shadow-2xl dark:bg-background dark:text-white"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-lg font-bold">Create</h2>
              <button type="button" aria-label="Close create menu" onClick={() => setSheetOpen(false)} className="grid h-9 w-9 place-items-center rounded-full bg-secondary dark:bg-white/10">
                <X className="h-5 w-5" />
              </button>
            </div>
            {[
              { label: "Upload video", detail: "Publish a long video", path: "/creator-dashboard?tab=upload", Icon: Upload },
              { label: "Upload Reel", detail: "Publish a short vertical Reel", path: "/creator-dashboard?format=short", Icon: Clapperboard },
              { label: "Create post", detail: "Share text and photos", path: "/feed?create=1", Icon: FileText },
              { label: "Add story", detail: "Share a moment for 24 hours", path: "/stories", Icon: Sparkles },
              { label: "Go live", detail: "Start a live stream", path: "/live", Icon: Radio },
            ].map(({ label, detail, path, Icon }) => (
              <button key={label} type="button" onClick={() => go(path)} className="flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left hover:bg-secondary dark:hover:bg-white/10">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-secondary text-foreground dark:bg-white/10 dark:text-white">
                  <Icon className="h-5 w-5" />
                </span>
                <span>
                  <span className="block font-semibold">{label}</span>
                  <span className="block text-sm text-muted-foreground dark:text-muted-foreground">{detail}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-[60] border-t border-border bg-white/95 backdrop-blur dark:border-border dark:bg-black/95">
        <div className="mx-auto flex max-w-md items-end px-2">
          {item("/feed", "Home", Home)}
          {item("/shorts", "Reels", Clapperboard)}
          <div className="flex flex-1 justify-center pb-2">
            <button
              type="button"
              aria-label="Create"
              onClick={() => setSheetOpen(true)}
              className="grid h-16 w-16 -translate-y-4 place-items-center rounded-full bg-[#0866ff] text-white shadow-lg shadow-blue-500/40 transition hover:bg-[#0756d6] active:scale-95"
            >
              <Plus className="h-9 w-9" />
            </button>
          </div>
          {item("/messages", "Messages", MessageCircle)}
          <button
            type="button"
            aria-label="Profile"
            onClick={() => go("/profile")}
            className={`flex flex-1 flex-col items-center gap-0.5 py-2.5 text-xs font-medium ${
              location === "/profile" ? "text-[#0866ff]" : "text-muted-foreground dark:text-foreground"
            }`}
          >
            <span className="grid h-7 w-7 place-items-center rounded-full bg-[#0866ff] text-xs font-bold text-white">
              {(user.name || user.email || "T").trim().charAt(0).toUpperCase()}
            </span>
            Profile
          </button>
        </div>
      </nav>
    </>
  );
}
