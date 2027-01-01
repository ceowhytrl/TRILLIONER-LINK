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

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background to-muted">
        <div className="animate-pulse">
          <div className="h-12 w-48 bg-muted rounded-lg mb-4" />
          <div className="h-6 w-64 bg-muted rounded-lg" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-muted py-12 px-4 text-foreground">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="text-center mb-12">
          <div className="inline-block mb-4">
            <div className="whitespace-nowrap text-3xl font-bold bg-gradient-to-r from-[#0866ff] to-blue-600 bg-clip-text text-transparent sm:text-5xl">
              TRILLIONER LINK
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
