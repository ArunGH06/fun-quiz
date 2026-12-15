const SHAPES = ["▲", "◆", "●", "■"];
const COLORS = ["bg-ans-red", "bg-ans-blue", "bg-ans-yellow", "bg-ans-green"];
const LETTERS = ["A", "B", "C", "D"];

export default function DistributionBar({
  distribution, correctIndex,
}: { distribution: number[]; correctIndex?: number }) {
  const max = Math.max(1, ...distribution);
  return (
    <div className="flex w-full flex-col gap-3">
      {distribution.map((count, i) => {
        const pct = Math.round((count / max) * 100);
        const correct = correctIndex === i;
        return (
          <div key={i} className="flex items-center gap-3">
            <span
              className={[
                "flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xl font-semibold text-white",
                COLORS[i],
                correct ? "ring-4 ring-brand-stroke" : "",
              ].join(" ")}
              aria-hidden
            >
              {SHAPES[i]}
            </span>
            <div className="h-10 flex-1 overflow-hidden rounded-xl bg-brand-header-bg">
              <div
                className={[
                  "flex h-full items-center justify-end rounded-xl px-3 text-lg font-semibold text-white transition-[width] duration-500",
                  COLORS[i],
                  correct ? "gold-glow ring-2 ring-brand-stroke" : "opacity-70",
                ].join(" ")}
                style={{ width: `${Math.max(pct, count > 0 ? 6 : 0)}%` }}
              >
                {count}
              </div>
            </div>
            <span className="w-6 shrink-0 text-center text-sm font-semibold text-brand-text-secondary">{LETTERS[i]}</span>
            {correct && <span className="text-2xl text-brand-stroke" aria-label="correct">✓</span>}
          </div>
        );
      })}
    </div>
  );
}
