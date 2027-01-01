import React from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";

/**
 * Designed sign-in card shown in place of a protected page when the
 * visitor is logged out. No redirect: the URL stays put and signing in
 * returns the user to the app. Uses theme tokens only (light = white,
 * dark = black surfaces).
 */
export function SignInCard({ title, description }: { title: string; description: string }) {
  const [, setLocation] = useLocation();
  return (
    <main className="grid min-h-dvh place-items-center bg-background px-4 py-10 text-foreground">
      <div className="w-full max-w-sm rounded-3xl border border-border bg-card p-8 text-center shadow-sm">
        <img src="/icon.svg" alt="" className="mx-auto h-14 w-14 rounded-2xl" />
        <p className="mt-4 whitespace-nowrap text-xl font-extrabold tracking-tight sm:text-2xl">
          TRILLIONER<span className="text-[#0866ff]"> LINK</span>
        </p>
        <h1 className="mt-6 text-lg font-semibold">{title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{description}</p>
        <Button
          onClick={() => setLocation("/login")}
          className="mt-6 w-full bg-[#0866ff] font-semibold text-white hover:bg-[#0756d6]"
        >
          Sign in
        </Button>
        <Button
          variant="outline"
          onClick={() => setLocation("/signup")}
          className="mt-3 w-full border-border bg-transparent font-semibold text-foreground hover:bg-accent"
        >
          Create account
        </Button>
        <button
          type="button"
          onClick={() => setLocation("/")}
          className="mt-5 text-sm font-medium text-muted-foreground hover:text-foreground hover:underline"
        >
          Back to home
        </button>
      </div>
    </main>
  );
}

/**
 * Neutral branded placeholder rendered while auth / onboarding state is
 * still resolving, so protected content never flashes before a gate
 * decision (sign-in card, verification, or mode selection) is known.
 */
export function GateLoading() {
  return (
    <main
      className="grid min-h-dvh place-items-center bg-background px-4 text-foreground"
      aria-busy="true"
      aria-label="Loading"
    >
      <div className="flex flex-col items-center gap-4">
        <img src="/icon.svg" alt="" className="h-14 w-14 animate-pulse rounded-2xl" />
        <p className="whitespace-nowrap text-lg font-extrabold tracking-tight">
          TRILLIONER<span className="text-[#0866ff]"> LINK</span>
        </p>
      </div>
    </main>
  );
}
