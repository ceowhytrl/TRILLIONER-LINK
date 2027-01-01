import React, { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { LevelBadge } from "./LevelBadge";
import { formatFollowers, getLevelEmoji } from "@/lib/levelUtils";
import { Trophy, ChevronDown } from "lucide-react";
import { Link } from "wouter";
import { profilePath } from "@/lib/profileLink";
import { useAuth } from "@/_core/hooks/useAuth";

interface LeaderboardProps {
  limit?: number;
}

/**
 * Leaderboard Component
 * Displays top users ranked by level and followers
 */
export const Leaderboard: React.FC<LeaderboardProps> = ({ limit = 20 }) => {
  const { user: viewer } = useAuth();
  const [offset, setOffset] = useState(0);
  const { data: leaderboard, isLoading } = trpc.levels.getLeaderboard.useQuery({
    limit,
    offset,
  });

  const handleLoadMore = () => {
    setOffset((prev) => prev + limit);
  };

  if (isLoading) {
    return (
      <Card className="p-6">
        <div className="space-y-3 animate-pulse">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-12 bg-secondary rounded-lg" />
          ))}
        </div>
      </Card>
    );
  }

  if (!leaderboard || leaderboard.users.length === 0) {
    return (
      <Card className="p-6 text-center">
        <p className="text-muted-foreground">No users on the leaderboard yet.</p>
      </Card>
    );
  }

  return (
    <Card className="p-6">
      <div className="space-y-4">
        {/* Header */}
        <div className="flex items-center gap-2 mb-6">
          <Trophy className="w-6 h-6 text-yellow-500" />
          <h2 className="text-2xl font-bold text-foreground">Leaderboard</h2>
          <span className="text-sm text-muted-foreground ml-auto">
            Top {leaderboard.total} creators
          </span>
        </div>

        {/* Leaderboard List */}
        <div className="space-y-2">
          {leaderboard.users.map((user, index) => (
            <div
              key={user.id}
              className={`flex items-center gap-4 p-4 rounded-lg border transition-all ${
                offset + index < 3
                  ? "bg-amber-500/10 border-amber-500/40"
                  : "bg-muted border-border hover:border-border"
              }`}
            >
              {/* Rank */}
              <div className="flex-shrink-0 w-10 h-10 flex items-center justify-center">
                {offset + index === 0 && <span className="text-2xl">🥇</span>}
                {offset + index === 1 && <span className="text-2xl">🥈</span>}
                {offset + index === 2 && <span className="text-2xl">🥉</span>}
                {offset + index >= 3 && (
                  <span className="font-bold text-muted-foreground text-lg">#{offset + index + 1}</span>
                )}
              </div>

              {/* User Info */}
              <Link href={profilePath({ id: user.id, handle: user.userHandle }, viewer?.id)} aria-label={`View ${user.userName || "user"} profile`} className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                {user.userAvatar ? (
                  <img src={user.userAvatar} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover" />
                ) : (
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-secondary font-semibold text-foreground">
                    {(user.userName || user.userHandle || "?").replace(/^@/, "").trim().charAt(0).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-semibold text-foreground">
                      {user.userName || (user.userHandle ? `@${user.userHandle}` : "Community member")}
                    </span>
                    <LevelBadge level={user.currentLevel} size="sm" />
                  </div>
                  <div className="truncate text-sm text-muted-foreground">
                    {user.userName && user.userHandle ? `@${user.userHandle} · ` : ""}
                    {formatFollowers(user.totalFollowers)} followers
                  </div>
                </div>
              </Link>

              {/* Stats */}
              <div className="flex-shrink-0 text-right">
                <div className="text-sm font-semibold text-foreground">
                  Level {user.currentLevel}
                </div>
                <div className="text-xs text-muted-foreground">
                  {user.levelUpCount} level ups
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Load More Button */}
        {leaderboard.total > leaderboard.offset + limit && (
          <Button
            onClick={handleLoadMore}
            variant="outline"
            className="w-full gap-2 mt-4"
          >
            <ChevronDown className="w-4 h-4" />
            Load More
          </Button>
        )}

        {/* Footer Info */}
        <div className="text-xs text-muted-foreground text-center mt-4 pt-4 border-t">
          Showing {leaderboard.offset + 1} - {Math.min(leaderboard.offset + limit, leaderboard.total)} of{" "}
          {leaderboard.total} users
        </div>
      </div>
    </Card>
  );
};

export default Leaderboard;
