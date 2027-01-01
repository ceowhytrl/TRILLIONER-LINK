import React, { useEffect } from "react";
import { useLocation } from "wouter";
import { ModeSelector } from "@/components/ModeSelector";
import { trpc } from "@/lib/trpc";

/**
 * WelcomeScreen Page
 * Shown to users on first login to choose between Social and Creator modes
 */
export const WelcomeScreen: React.FC = () => {
  const [, navigate] = useLocation();
  const { data: currentMode, isLoading } = trpc.dualMode.getCurrentMode.useQuery();

  // If user has already selected a mode, redirect to home
  useEffect(() => {
    if (!isLoading && currentMode?.modeSelected) {
      navigate("/");
    }
  }, [currentMode, isLoading, navigate]);

  const handleModeSelected = (mode: "social" | "creator") => {
    // Redirect to home after mode selection
    setTimeout(() => {
      navigate("/");
    }, 1000);
  };

  // Hold while loading, and while the already-selected redirect to "/"
  // is in flight, so the mode picker never flashes for returning users.
  if (isLoading || currentMode?.modeSelected) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-background text-foreground" aria-busy="true" aria-label="Loading">
        <div className="flex flex-col items-center gap-4">
          <img src="/icon.svg" alt="" className="h-14 w-14 animate-pulse rounded-2xl" />
          <p className="whitespace-nowrap text-lg font-extrabold tracking-tight">
            TRILLIONER<span className="text-[#0866ff]"> LINK</span>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-muted py-12 px-4 text-foreground">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="text-center mb-12">
          <img src="/icon.svg" alt="TRILLIONER LINK logo" className="mx-auto mb-4 h-16 w-16 rounded-3xl" />
          <div className="mb-4">
            <div className="whitespace-nowrap text-2xl font-extrabold tracking-tight text-foreground min-[400px]:text-3xl sm:text-5xl">
              TRILLIONER<span className="text-[#0866ff]"> LINK</span>
            </div>
          </div>
          <p className="text-muted-foreground text-lg">
            The all-in-one platform for creators and communities
          </p>
        </div>

        {/* Mode Selector */}
        <ModeSelector onModeSelected={handleModeSelected} isInitialSetup={true} />

        {/* Footer */}
        <div className="mt-16 text-center text-muted-foreground text-sm">
          <p className="mb-3">
            Already have an account?{" "}
            <a href="/login" className="font-semibold text-[#0866ff] hover:underline">
              Sign in
            </a>
          </p>
          <p>
            By choosing a mode, you agree to our{" "}
            <a href="/terms" className="text-[#3ea6ff] hover:underline">
              Terms of Service
            </a>{" "}
            and{" "}
            <a href="/privacy" className="text-[#3ea6ff] hover:underline">
              Privacy Policy
            </a>
          </p>
        </div>
      </div>
    </div>
  );
};

export default WelcomeScreen;
