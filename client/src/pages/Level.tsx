import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Leaderboard } from "@/components/Leaderboard";
import { LevelBadge } from "@/components/LevelBadge";
import { LevelProgressBar } from "@/components/LevelProgressBar";
import {
  LEVEL_DESCRIPTIONS,
  LEVEL_THRESHOLDS,
  formatFollowers,
  getLevelEmoji,
} from "@/lib/levelUtils";
import { trpc } from "@/lib/trpc";
import { ChevronRight, Gift, Trophy } from "lucide-react";
import { useLocation } from "wouter";

export default function Level() {
  const { isAuthenticated } = useAuth();
  const [, setLocation] = useLocation();
  const levelStats = trpc.levels.getLevelStats.useQuery(undefined, {
    enabled: isAuthenticated,
    retry: false,
  });

  if (!isAuthenticated) {
    return (
      <main className="grid min-h-screen place-items-center bg-background p-6 text-foreground">
        <Card className="max-w-md border-border bg-card p-8 text-center">
          <Trophy className="mx-auto h-10 w-10 text-[#3ea6ff]" />
          <h1 className="mt-4 text-2xl font-bold">Your Level</h1>
          <p className="mt-2 text-muted-foreground">
            Sign in to see your level, progress, and rewards.
          </p>
          <Button className="mt-5" onClick={() => setLocation("/login")}>
            Sign in
          </Button>
        </Card>
      </main>
    );
  }

  const stats = levelStats.data;
  const currentLevel = stats?.currentLevel ?? 1;

  return (
    <main className="min-h-dvh bg-background px-4 pt-6 pb-[calc(2rem+env(safe-area-inset-bottom))] text-foreground sm:px-6">
      <div className="mx-auto max-w-2xl space-y-5">
        <header>
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#3ea6ff]">
            TRILLIONER LINK
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">Level</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Grow your followers to unlock higher levels and rewards.
          </p>
        </header>

        {levelStats.isLoading ? (
          <Card className="h-36 animate-pulse border-border bg-card p-5" />
        ) : levelStats.error ? (
          <Card className="border-rose-400/30 bg-rose-500/10 p-5">
            <p className="font-semibold">Level data is unavailable right now.</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Please try again in a moment.
            </p>
          </Card>
        ) : (
          <>
            {/* Fallback while stats are missing: badge + progress stay
                visible instead of an empty card. */}
            {!stats && (
              <Card className="border-border bg-card p-5">
                <LevelBadge level={1} followers={0} size="lg" showDescription />
                <div className="mt-4">
                  <LevelProgressBar currentLevel={1} followers={0} showDetails />
                </div>
              </Card>
            )}
            {stats && (
          <>
            <Card className="border-border bg-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <LevelBadge
                  level={stats.currentLevel}
                  followers={stats.totalFollowers}
                  size="lg"
                  showDescription
                />
                <div className="text-right">
                  <p className="text-2xl font-bold">
                    {formatFollowers(stats.totalFollowers)}
                  </p>
                  <p className="text-xs text-muted-foreground">Followers</p>
                </div>
              </div>
              <div className="mt-4">
                <LevelProgressBar
                  currentLevel={stats.currentLevel}
                  followers={stats.totalFollowers}
                  showDetails
                />
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-secondary p-3">
                  <p className="text-lg font-bold">{stats.currentLevel}</p>
                  <p className="text-xs text-muted-foreground">Current Level</p>
                </div>
                <div className="rounded-xl bg-secondary p-3">
                  <p className="text-lg font-bold">
                    {formatFollowers(stats.totalFollowers)}
                  </p>
                  <p className="text-xs text-muted-foreground">Followers</p>
                </div>
                <div className="rounded-xl bg-secondary p-3">
                  <p className="text-lg font-bold">
                    {stats.currentLevel >= 20
                      ? "∞"
                      : formatFollowers(stats.nextLevelThreshold)}
                  </p>
                  <p className="text-xs text-muted-foreground">Next Target</p>
                </div>
              </div>
            </Card>
          </>
            )}
          </>
        )}

        <button
          type="button"
          onClick={() => setLocation("/profile-rewards")}
          className="flex w-full items-center gap-3 rounded-2xl border border-border bg-card px-4 py-4 text-left text-sm font-medium hover:bg-accent"
        >
          <Gift className="h-5 w-5 text-[#3ea6ff]" />
          <span>
            Profile rewards
            <span className="block text-xs font-normal text-muted-foreground">
              Badges and profile themes you can unlock
            </span>
          </span>
          <ChevronRight className="ml-auto h-5 w-5 text-muted-foreground" />
        </button>

        <section>
          <h2 className="text-lg font-semibold">All levels</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Followers needed for each level, from Newcomer to Supreme.
          </p>
          <div className="mt-3 overflow-hidden rounded-2xl border border-border">
            {Array.from({ length: 20 }, (_, index) => index + 1).map(
              (level) => {
                const isCurrent = level === currentLevel;
                const reached = level < currentLevel;
                return (
                  <div
                    key={level}
                    className={`flex items-center gap-3 px-4 py-3 text-sm ${
                      isCurrent
                        ? "bg-[#0866ff]/15 font-semibold"
                        : "bg-card"
                    } ${level > 1 ? "border-t border-border" : ""}`}
                  >
                    <span className="w-8 text-center" aria-hidden="true">
                      {getLevelEmoji(level)}
                    </span>
                    <span className="min-w-0 flex-1">
                      Level {level}
                      <span className="block truncate text-xs font-normal text-muted-foreground">
                        {LEVEL_DESCRIPTIONS[level]}
                      </span>
                    </span>
                    {isCurrent && (
                      <span className="rounded-full bg-[#0866ff] px-2.5 py-1 text-xs font-semibold text-white">
                        You
                      </span>
                    )}
                    {reached && (
                      <span className="text-xs text-muted-foreground">
                        Reached
                      </span>
                    )}
                    <span className="text-right tabular-nums">
                      {formatFollowers(LEVEL_THRESHOLDS[level])}
                      <span className="block text-xs font-normal text-muted-foreground">
                        followers
                      </span>
                    </span>
                  </div>
                );
              },
            )}
          </div>
        </section>

        <section>
          <h2 className="text-lg font-semibold">Top Creators</h2>
          <div className="mt-3">
            <Leaderboard limit={10} />
          </div>
        </section>
      </div>
    </main>
  );
}
