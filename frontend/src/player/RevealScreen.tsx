import { useEffect } from "react";
import { sfx } from "../lib/sound";
import type { Snapshot } from "../lib/types";

type RevealSnapshot = Extract<Snapshot, { phase: "question_reveal" }>;

const SHAPES = ["▲", "◆", "●", "■"];
const COLORS = ["bg-ans-red", "bg-ans-blue", "bg-ans-yellow", "bg-ans-green"];
const LETTERS = ["A", "B", "C", "D"];

export default function RevealScreen({ snapshot }: { snapshot: RevealSnapshot }) {
  const { correct_option_index, distribution, you } = snapshot;
  const maxCount = Math.max(1, ...distribution);

  useEffect(() => {
    if (you) (you.correct ? sfx.correct : sfx.wrong)();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snapshot.question_index]);

  return (
    <div className="mx-auto flex min-h-full max-w-md flex-col items-center gap-6 p-5 text-center animate-fade-in">
      <div className="card w-full p-6">
        {you ? (
          you.correct ? (
            <div className="flex flex-col items-center gap-1">
              <p className="text-5xl" aria-hidden>🎉</p>
              <p className="font-serif text-3xl font-semibold text-brand-stroke">Correct! +{you.points_awarded}</p>
              <p className="font-semibold text-brand-text-secondary">Total: {you.total_score} · Rank #{you.rank}</p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-1">
              <p className="text-5xl" aria-hidden>😬</p>
              <p className="font-serif text-3xl font-semibold text-brand-text-secondary">Not this time</p>
              <p className="font-semibold text-brand-text-secondary">Total: {you.total_score} · Rank #{you.rank}</p>
            </div>
          )
        ) : (
          <p className="font-serif text-2xl font-semibold text-brand-text-primary">Round over!</p>
        )}
      </div>

      <div className="w-full">
        <p className="label-eyebrow mb-2">Correct answer</p>
        <div className="flex items-end justify-center gap-3">
          {distribution.map((count, index) => {
            const isCorrect = index === correct_option_index;
            const pct = Math.max(8, (count / maxCount) * 100);
            return (
              <div key={index} className="flex flex-1 flex-col items-center gap-1">
                <span className="text-xs font-semibold text-brand-text-secondary">{count}</span>
                <div
                  className={[
                    "flex w-full flex-col items-center justify-end gap-1 rounded-t-xl pb-1 text-white transition-all",
                    COLORS[index],
                    isCorrect ? "ring-4 ring-brand-stroke" : "opacity-60",
                  ].join(" ")}
                  style={{ height: `${pct}px`, minHeight: 40 }}
                >
                  <span className="text-lg font-semibold">{SHAPES[index]}</span>
                </div>
                <span className="text-xs font-semibold text-brand-text-primary">
                  {LETTERS[index]} {isCorrect && <span className="text-brand-stroke-dark">✓</span>}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
