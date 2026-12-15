import Avatar from "./Avatar";
import StreakBadge from "./StreakBadge";
import type { LeaderRow } from "../lib/types";

export default function LeaderboardList({
  rows, highlightPlayerId, limit,
}: { rows: LeaderRow[]; highlightPlayerId?: string; limit?: number }) {
  const shown = limit ? rows.slice(0, limit) : rows;
  return (
    <ol className="flex w-full max-w-md flex-col gap-2">
      {shown.map((row) => {
        const mine = row.player_id === highlightPlayerId;
        return (
          <li
            key={row.player_id}
            className={[
              "flex items-center gap-3 rounded-2xl border px-3 py-2 luxury-shadow transition animate-fade-in",
              mine
                ? "border-brand-stroke border-l-4 bg-brand-stroke/10 text-brand-text-primary"
                : "border-brand-stroke-secondary bg-brand-card-bg text-brand-text-primary",
            ].join(" ")}
          >
            <span className="w-8 shrink-0 text-center font-sans text-lg font-semibold tabular-nums text-brand-text-secondary">{row.rank}</span>
            <Avatar config={row.avatar_config} size={40} ring={mine} />
            <span className="flex-1 truncate font-sans font-semibold">{row.name}</span>
            <StreakBadge streak={row.streak} />
            <span className="font-sans font-semibold tabular-nums text-brand-stroke-dark">{row.total_score}</span>
          </li>
        );
      })}
    </ol>
  );
}
