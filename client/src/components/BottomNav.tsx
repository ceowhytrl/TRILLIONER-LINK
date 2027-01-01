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
      className={`flex min-w-0 flex-1 flex-col items-center gap-1 py-3 text-sm font-medium ${
        location === path ? "text-[#0866ff]" : "text-muted-foreground"
      }`}
    >
      <Icon className="h-8 w-8 shrink-0" />
      <span className="max-w-full truncate">{label}</span>
    </button>
  );

  return (
    <>
      {/* Spacer so page content can scroll clear of the fixed nav and
          the raised center "+" button, including the home-indicator
          safe area. */}
      <div className="h-[calc(8rem+env(safe-area-inset-bottom))]" aria-hidden="true" />
      {sheetOpen && (
        <div className="fixed inset-0 z-[70] bg-black/50" onClick={() => setSheetOpen(false)}>
          <div
            className="absolute inset-x-0 bottom-0 mx-auto max-w-md rounded-t-3xl bg-card p-4 pb-[calc(2rem+env(safe-area-inset-bottom))] text-card-foreground shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-lg font-bold">Create</h2>
              <button type="button" aria-label="Close create menu" onClick={() => setSheetOpen(false)} className="grid h-9 w-9 place-items-center rounded-full bg-secondary">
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
              <button key={label} type="button" onClick={() => go(path)} className="flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left hover:bg-accent">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-secondary text-foreground">
                  <Icon className="h-5 w-5" />
                </span>
                <span>
                  <span className="block font-semibold">{label}</span>
                  <span className="block text-sm text-muted-foreground">{detail}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-[60] border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
      >
        <div className="mx-auto flex w-full min-w-0 max-w-xl items-end px-1">
          {item("/feed", "Home", Home)}
          {item("/shorts", "Reels", Clapperboard)}
          <div className="flex min-w-0 flex-1 shrink-0 justify-center pb-2">
            <button
              type="button"
              aria-label="Create"
              onClick={() => setSheetOpen(true)}
              className="grid h-[4.5rem] w-[4.5rem] -translate-y-4 place-items-center rounded-full bg-[#0866ff] text-white shadow-lg shadow-blue-500/40 transition hover:bg-[#0756d6] active:scale-95"
            >
              <Plus className="h-10 w-10" />
            </button>
          </div>
          {item("/messages", "Messages", MessageCircle)}
          <button
            type="button"
            aria-label="Profile"
            onClick={() => go("/profile")}
            className={`flex min-w-0 flex-1 flex-col items-center gap-1 py-3 text-sm font-medium ${
              location === "/profile" ? "text-[#0866ff]" : "text-muted-foreground"
            }`}
          >
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#0866ff] text-sm font-bold text-white">
              {(user.name || user.email || "T").trim().charAt(0).toUpperCase()}
            </span>
            <span className="max-w-full truncate">Profile</span>
          </button>
        </div>
      </nav>
    </>
  );
}
