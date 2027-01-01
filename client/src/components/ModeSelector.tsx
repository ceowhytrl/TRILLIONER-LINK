import React, { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Users, Video, CheckCircle } from "lucide-react";
import { trpc } from "@/lib/trpc";

interface ModeSelectorProps {
  onModeSelected?: (mode: "social" | "creator") => void;
  isInitialSetup?: boolean;
}

/**
 * ModeSelector Component
 * Allows users to choose between Social Mode and Creator Mode
 * Used during first-time setup and in settings
 */
export const ModeSelector: React.FC<ModeSelectorProps> = ({
  onModeSelected,
  isInitialSetup = false,
}) => {
  const [selectedMode, setSelectedMode] = useState<"social" | "creator" | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const initMutation = trpc.dualMode.initializeModePreferences.useMutation();
  const switchMutation = trpc.dualMode.switchMode.useMutation();
  const utils = trpc.useUtils();

  const handleModeSelect = async (mode: "social" | "creator") => {
    setSelectedMode(mode);
    setIsLoading(true);

    try {
      if (isInitialSetup) {
        await initMutation.mutateAsync({ selectedMode: mode });
      } else {
        await switchMutation.mutateAsync({ newMode: mode });
      }
      await utils.dualMode.getCurrentMode.invalidate();
      onModeSelected?.(mode);
    } catch (error) {
      console.error("Error selecting mode:", error);
      setSelectedMode(null);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {isInitialSetup && (
        <div className="text-center mb-8">
          <h2 className="text-3xl font-bold text-foreground mb-2">
            Choose Your Platform Mode
          </h2>
          <p className="text-muted-foreground">
            Select the experience that best fits your needs. You can change this anytime in settings.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Social Mode Card */}
        <Card
          className={`p-8 cursor-pointer transition-all transform hover:scale-105 ${
            selectedMode === "social"
              ? "ring-2 ring-[#3ea6ff] bg-secondary"
              : "hover:shadow-lg"
          }`}
          onClick={() => handleModeSelect("social")}
        >
          <div className="text-center">
            {selectedMode === "social" && (
              <div className="flex justify-center mb-4">
                <CheckCircle className="w-8 h-8 text-[#3ea6ff]" />
              </div>
            )}
            <Users className="w-16 h-16 text-[#3ea6ff] mx-auto mb-4" />
            <h3 className="text-2xl font-bold text-foreground mb-2">Social Mode</h3>
            <p className="text-foreground mb-4">
              Connect with friends and communities
            </p>

            <div className="bg-card rounded-lg p-4 mb-6 text-left space-y-2">
              <div className="flex items-center gap-2">
                <span className="text-[#3ea6ff] font-bold">•</span>
                <span className="text-sm text-muted-foreground">Follow & Followers</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[#3ea6ff] font-bold">•</span>
                <span className="text-sm text-muted-foreground">Share Posts & Photos</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[#3ea6ff] font-bold">•</span>
                <span className="text-sm text-muted-foreground">Stories & Reels</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[#3ea6ff] font-bold">•</span>
                <span className="text-sm text-muted-foreground">Like & Comment</span>
              </div>
            </div>

            <Button
              onClick={(e) => {
                e.stopPropagation();
                handleModeSelect("social");
              }}
              disabled={isLoading}
              className={`w-full ${
                selectedMode === "social"
                  ? "bg-[#0866ff] hover:bg-[#0866ff]"
                  : "bg-secondary text-muted-foreground hover:bg-secondary"
              }`}
            >
              {selectedMode === "social" && isLoading ? "Setting up..." : "Choose Social Mode"}
            </Button>
          </div>
        </Card>

        {/* Creator Mode Card */}
        <Card
          className={`p-8 cursor-pointer transition-all transform hover:scale-105 ${
            selectedMode === "creator"
              ? "ring-2 ring-red-500 bg-red-50"
              : "hover:shadow-lg"
          }`}
          onClick={() => handleModeSelect("creator")}
        >
          <div className="text-center">
            {selectedMode === "creator" && (
              <div className="flex justify-center mb-4">
                <CheckCircle className="w-8 h-8 text-red-500" />
              </div>
            )}
            <Video className="w-16 h-16 text-red-500 mx-auto mb-4" />
            <h3 className="text-2xl font-bold text-foreground mb-2">Creator Mode</h3>
            <p className="text-foreground mb-4">
              Publish videos and build your audience
            </p>

            <div className="bg-card rounded-lg p-4 mb-6 text-left space-y-2">
              <div className="flex items-center gap-2">
                <span className="text-red-500 font-bold">•</span>
                <span className="text-sm text-muted-foreground">Subscribe & Subscribers</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-red-500 font-bold">•</span>
                <span className="text-sm text-muted-foreground">Upload Videos</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-red-500 font-bold">•</span>
                <span className="text-sm text-muted-foreground">View Analytics</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-red-500 font-bold">•</span>
                <span className="text-sm text-muted-foreground">Monetization Options</span>
              </div>
            </div>

            <Button
              onClick={(e) => {
                e.stopPropagation();
                handleModeSelect("creator");
              }}
              disabled={isLoading}
              className={`w-full ${
                selectedMode === "creator"
                  ? "bg-red-600 hover:bg-red-700"
                  : "bg-secondary text-muted-foreground hover:bg-secondary"
              }`}
            >
              {selectedMode === "creator" && isLoading ? "Setting up..." : "Choose Creator Mode"}
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default ModeSelector;
