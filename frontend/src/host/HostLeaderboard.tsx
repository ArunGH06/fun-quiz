import LeaderboardList from "../components/LeaderboardList";
import type { Snapshot } from "../lib/types";

type LeaderboardSnapshot = Extract<Snapshot, { phase: "leaderboard" }>;

export default function HostLeaderboard({ snapshot }: { snapshot: LeaderboardSnapshot }) {
  return (
    <div className="flex min-h-screen flex-col items-center gap-6 bg-brand-bg p-8 animate-fade-in">
      <h1 className="text-center font-serif text-4xl font-semibold tracking-tight text-brand-text-primary sm:text-5xl">
        Leaderboard <span className="text-brand-stroke">✦</span>
      </h1>
      <div className="w-full max-w-2xl scale-105 sm:scale-110">
        <LeaderboardList rows={snapshot.leaderboard} limit={8} />
      </div>
    </div>
  );
}
