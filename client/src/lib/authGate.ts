/**
 * Route access classification for the app-level auth gate.
 *
 * Public routes render for everyone, signed in or not, and must never
 * bounce a logged-out visitor to /welcome. Protected routes require an
 * account: logged-out visitors get a designed sign-in card in place
 * (no redirect, no flash of the protected page). Mode selection
 * (/welcome, /mode-selection) is protected too — choosing a mode only
 * happens after sign-in.
 */

export const PUBLIC_PATHS = new Set([
  "/",
  "/videos",
  "/shorts",
  "/reels",
  "/login",
  "/signup",
  "/terms",
  "/privacy",
  "/verify",
]);

/** Protected routes and the sign-in card copy shown for each. */
export const PROTECTED_PATHS: Record<string, { title: string; description: string }> = {
  "/feed": {
    title: "Welcome to your feed",
    description: "Sign in to see posts from people you follow and share what is on your mind.",
  },
  "/explore": {
    title: "Discover people and ideas",
    description: "Sign in to explore trending topics, find creators, and see what everyone is talking about.",
  },
  "/profile": {
    title: "Your profile",
    description: "Sign in to view and manage your profile, posts, and followers.",
  },
  "/settings": {
    title: "Settings",
    description: "Sign in to manage your account, privacy, and preferences.",
  },
  "/creator-dashboard": {
    title: "Creator Dashboard",
    description: "Sign in to upload videos, track analytics, and manage your channel.",
  },
  "/level": {
    title: "Your Level",
    description: "Sign in to see your level, progress, and rewards.",
  },
  "/messages": {
    title: "Messages",
    description: "Sign in to read and send messages.",
  },
  "/stories": {
    title: "Stories",
    description: "Sign in to watch stories and share your own moments.",
  },
  "/live": {
    title: "Live",
    description: "Sign in to watch live streams and go live yourself.",
  },
  "/welcome": {
    title: "Choose your mode",
    description: "Sign in first, then pick Social or Creator mode to finish setting up your account.",
  },
  "/mode-selection": {
    title: "Choose your mode",
    description: "Sign in first, then pick Social or Creator mode to finish setting up your account.",
  },
};

export function isProtectedPath(location: string): boolean {
  return Object.prototype.hasOwnProperty.call(PROTECTED_PATHS, location);
}

export function isPublicPath(location: string): boolean {
  return PUBLIC_PATHS.has(location);
}
