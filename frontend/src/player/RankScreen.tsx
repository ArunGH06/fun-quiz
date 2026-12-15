import LeaderboardList from "../components/LeaderboardList";
import StreakBadge from "../components/StreakBadge";
import type { Snapshot } from "../lib/types";

type RankSnapshot = Extract<Snapshot, { phase: "leaderboard" }>;

export default function RankScreen({ snapshot }: { snapshot: RankSnapshot }) {
  const { leaderboard, you } = snapshot;
  const myRow = you ? leaderboard.find((row) => row.rank === you.rank) : undefined;

  return (
    <div className="mx-auto flex min-h-full max-w-md flex-col items-center gap-5 p-5 animate-fade-in">
      {you && (
        <div className="flex flex-col items-center gap-2">
          <h1 className="text-center font-serif text-3xl font-semibold tracking-tight text-brand-stroke">You're #{you.rank}!</h1>
          {myRow && <StreakBadge streak={myRow.streak} />}
        </div>
      )}
      <p className="label-eyebrow">Leaderboard</p>
      <LeaderboardList rows={leaderboard} highlightPlayerId={myRow?.player_id} limit={5} />
    </div>
  );
}
