import Avatar from "./Avatar";
import type { LeaderRow } from "../lib/types";

const MEDALS: Record<number, string> = { 1: "🥇", 2: "🥈", 3: "🥉" };
// Visual order on the podium: 2nd, 1st, 3rd — with 1st tallest in the middle.
const ORDER = [2, 1, 3];
const HEIGHTS: Record<number, string> = { 1: "h-40", 2: "h-28", 3: "h-20" };
// Gold accent descends into neutral: solid gold → warm neutral → gold wash.
const BLOCKS: Record<number, string> = {
  1: "bg-brand-stroke text-white",
  2: "bg-brand-header-bg text-brand-text-primary",
  3: "bg-brand-stroke/35 text-brand-stroke-dark",
};

export default function Podium({ top3 }: { top3: LeaderRow[] }) {
  const byRank = new Map(top3.map((row) => [row.rank, row]));
  return (
    <div className="flex w-full max-w-md items-end justify-center gap-3">
      {ORDER.map((rank) => {
        const row = byRank.get(rank);
        if (!row) return <div key={rank} className="flex-1" />;
        return (
          <div key={rank} className="flex flex-1 flex-col items-center gap-2 animate-pop-in">
            <span className="text-3xl" aria-hidden>{MEDALS[rank]}</span>
            <Avatar config={row.avatar_config} size={rank === 1 ? 72 : 56} ring={rank === 1} />
            <span className="max-w-full truncate text-center font-sans text-sm font-semibold text-brand-text-primary">{row.name}</span>
            <span className="text-xs font-semibold tabular-nums text-brand-stroke-dark">{row.total_score} pts</span>
            {/* text-2xl/bold keeps the white "#1" readable on the gold block. */}
            <div
              className={`flex w-full items-start justify-center rounded-t-xl ${HEIGHTS[rank]} ${BLOCKS[rank]} pt-1 font-serif text-2xl font-bold`}
            >
              #{rank}
            </div>
          </div>
        );
      })}
    </div>
  );
}
