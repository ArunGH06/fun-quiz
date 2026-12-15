import { useEffect } from "react";
import Podium from "../components/Podium";
import LeaderboardList from "../components/LeaderboardList";
import Confetti from "../components/Confetti";
import { sfx } from "../lib/sound";
import type { Snapshot } from "../lib/types";

type FinalSnapshot = Extract<Snapshot, { phase: "final_podium" }>;

export default function HostFinal({ snapshot }: { snapshot: FinalSnapshot }) {
  useEffect(() => { sfx.fanfare(); }, []);

  return (
    <div className="relative flex min-h-screen flex-col items-center gap-8 overflow-hidden bg-brand-bg p-8 animate-fade-in">
      <Confetti />
      <h1 className="text-center font-serif text-5xl font-semibold tracking-tight text-brand-text-primary sm:text-6xl">🏆 Final Results 🏆</h1>
      <div className="w-full max-w-2xl scale-110">
        <Podium top3={snapshot.podium} />
      </div>
      <div className="w-full max-w-md">
        <LeaderboardList rows={snapshot.leaderboard} />
      </div>
    </div>
  );
}
