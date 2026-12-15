import { useEffect } from "react";
import Podium from "../components/Podium";
import LeaderboardList from "../components/LeaderboardList";
import Confetti from "../components/Confetti";
import { sfx } from "../lib/sound";
import type { Snapshot } from "../lib/types";

type FinalSnapshot = Extract<Snapshot, { phase: "final_podium" }>;

export default function FinalScreen({ snapshot }: { snapshot: FinalSnapshot }) {
  const { leaderboard, podium, you } = snapshot;
  const myRow = you ? leaderboard.find((row) => row.rank === you.rank) : undefined;
  const onPodium = Boolean(you && you.rank <= 3);

  useEffect(() => { sfx.fanfare(); }, []);

  return (
    <div className="relative mx-auto flex min-h-full max-w-md flex-col items-center gap-6 overflow-hidden p-5 text-center animate-fade-in">
      <Confetti />
      <h1 className="font-serif text-3xl font-semibold tracking-tight text-brand-text-primary">Final Results <span className="text-brand-stroke">🏆</span></h1>
      {onPodium && (
        <p className="animate-bounce font-serif text-xl font-semibold text-brand-stroke-dark">
          You made the podium — #{you!.rank}! 🎉
        </p>
      )}
      <Podium top3={podium} />
      <p className="label-eyebrow">Full leaderboard</p>
      <LeaderboardList rows={leaderboard} highlightPlayerId={myRow?.player_id} />
    </div>
  );
}
