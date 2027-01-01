import React from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { trpc } from "@/lib/trpc";
import { Play, Users, Zap, Share2 } from "lucide-react";

export default function ModeSelection() {
  const [, navigate] = useLocation();
  const setModeMutation = trpc.dualMode.initializeModePreferences.useMutation();

  const handleModeSelect = (mode: "creator" | "social") => {
    setModeMutation.mutate(
      { selectedMode: mode },
      {
        onSuccess: () => {
          navigate("/");
        },
      }
    );
  };

  return (
    <div className="relative min-h-dvh overflow-x-clip bg-background flex items-center justify-center p-4 text-foreground">
      {/* Background animations */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 right-0 w-96 h-96 bg-accent rounded-full mix-blend-multiply filter blur-3xl opacity-20 animate-blob"></div>
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-accent rounded-full mix-blend-multiply filter blur-3xl opacity-20 animate-blob animation-delay-2000"></div>
      </div>

      <div className="relative z-10 w-full max-w-6xl">
        <div className="text-center mb-12">
          <img src="/icon.svg" alt="TRILLIONER LINK logo" className="mx-auto mb-4 h-16 w-16 rounded-3xl" />
          <p className="mb-2 whitespace-nowrap text-lg font-extrabold tracking-tight text-foreground">
            TRILLIONER<span className="text-[#0866ff]"> LINK</span>
          </p>
          <h1 className="text-3xl font-bold text-foreground mb-4 sm:text-5xl">
            Choose Your Mode
          </h1>
          <p className="text-xl text-muted-foreground">
            Select how you want to use TRILLIONER LINK
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Creator Mode */}
          <Card className="p-8 shadow-2xl border-0 bg-card backdrop-blur transition transform md:hover:scale-[1.02] cursor-pointer">
            <div className="text-center">
              <div className="inline-block p-4 bg-red-500/15 rounded-full mb-6">
                <Play className="w-12 h-12 text-red-600" />
              </div>
              <h2 className="text-3xl font-bold text-foreground mb-4">Creator Mode</h2>
              <p className="text-muted-foreground mb-6">
                Create channels, upload videos, and gain subscribers
              </p>

              <div className="space-y-3 mb-8 text-left">
                <div className="flex items-center space-x-3">
                  <Zap className="w-5 h-5 text-yellow-500 flex-shrink-0" />
                  <span className="text-muted-foreground">Video uploads & streaming</span>
                </div>
                <div className="flex items-center space-x-3">
                  <Users className="w-5 h-5 text-blue-500 flex-shrink-0" />
                  <span className="text-muted-foreground">Subscribers system</span>
                </div>
                <div className="flex items-center space-x-3">
                  <Zap className="w-5 h-5 text-green-500 flex-shrink-0" />
                  <span className="text-muted-foreground">Channel analytics</span>
                </div>
                <div className="flex items-center space-x-3">
                  <Zap className="w-5 h-5 text-[#3ea6ff] flex-shrink-0" />
                  <span className="text-muted-foreground">Monetization options</span>
                </div>
              </div>

              <Button
                onClick={() => handleModeSelect("creator")}
                disabled={setModeMutation.isPending}
                className="w-full bg-red-600 hover:bg-red-700 text-white font-semibold py-3 rounded-lg transition disabled:opacity-60"
              >
                {setModeMutation.isPending ? "Selecting..." : "Choose Creator Mode"}
              </Button>
            </div>
          </Card>

          {/* Social Mode */}
          <Card className="p-8 shadow-2xl border-0 bg-card backdrop-blur transition transform md:hover:scale-[1.02] cursor-pointer">
            <div className="text-center">
              <div className="inline-block p-4 bg-blue-500/15 rounded-full mb-6">
                <Share2 className="w-12 h-12 text-blue-600" />
              </div>
              <h2 className="text-3xl font-bold text-foreground mb-4">Social Mode</h2>
              <p className="text-muted-foreground mb-6">
                Share posts, stories, and connect with friends and followers
              </p>

              <div className="space-y-3 mb-8 text-left">
                <div className="flex items-center space-x-3">
                  <Share2 className="w-5 h-5 text-[#3ea6ff] flex-shrink-0" />
                  <span className="text-muted-foreground">Posts, stories & reels</span>
                </div>
                <div className="flex items-center space-x-3">
                  <Users className="w-5 h-5 text-[#3ea6ff] flex-shrink-0" />
                  <span className="text-muted-foreground">Followers & friends</span>
                </div>
                <div className="flex items-center space-x-3">
                  <Zap className="w-5 h-5 text-green-500 flex-shrink-0" />
                  <span className="text-muted-foreground">Direct messaging</span>
                </div>
                <div className="flex items-center space-x-3">
                  <Zap className="w-5 h-5 text-orange-500 flex-shrink-0" />
                  <span className="text-muted-foreground">Live streaming</span>
                </div>
              </div>

              <Button
                onClick={() => handleModeSelect("social")}
                disabled={setModeMutation.isPending}
                className="w-full bg-[#0866ff] hover:bg-[#0756d6] text-white font-semibold py-3 rounded-lg transition disabled:opacity-60"
              >
                {setModeMutation.isPending ? "Selecting..." : "Choose Social Mode"}
              </Button>
            </div>
          </Card>
        </div>

        <div className="mt-12 text-center">
          <p className="text-muted-foreground mb-4">
            You can change your mode anytime in settings
          </p>
          <p className="text-muted-foreground mb-4">
            Already have an account?{" "}
            <a href="/login" className="font-semibold text-[#0866ff] hover:underline">
              Sign in
            </a>
          </p>
          <Button
            variant="outline"
            onClick={() => navigate("/")}
            className="px-6 py-2"
          >
            Skip for now
          </Button>
        </div>
      </div>

      <style>{`
        @keyframes blob {
          0%, 100% {
            transform: translate(0, 0) scale(1);
          }
          33% {
            transform: translate(30px, -50px) scale(1.1);
          }
          66% {
            transform: translate(-20px, 20px) scale(0.9);
          }
        }
        .animate-blob {
          animation: blob 7s infinite;
        }
        .animation-delay-2000 {
          animation-delay: 2s;
        }
      `}</style>
    </div>
  );
}
