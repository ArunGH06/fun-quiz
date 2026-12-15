import { useEffect, useRef, useState } from "react";
import { REACTIONS, REACTION_COOLDOWN_MS } from "../lib/reactions";

/**
 * Dumb emoji bar. Owns only its local cooldown so a swallowed tap reads as
 * intentional; the server cooldown is the real gate.
 */
export default function ReactionBar({
  onReact, className,
}: { onReact: (emoji: string) => void; className?: string }) {
  const [cooling, setCooling] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  function handle(emoji: string) {
    if (cooling) return;
    setCooling(true);
    onReact(emoji);
    timer.current = setTimeout(() => setCooling(false), REACTION_COOLDOWN_MS);
  }

  return (
    <div
      className={[
        "overflow-hidden rounded-full border border-brand-stroke-secondary bg-brand-card-bg p-1.5 luxury-shadow",
        className ?? "",
      ].join(" ")}
    >
      {/* Scrolls horizontally once the emoji outgrow the screen. Buttons never
          shrink, so the row overflows instead of squashing them below tap size. */}
      <div
        data-reaction-scroller
        className="scroll-slim flex items-center gap-1 overflow-x-auto scroll-smooth pb-1"
      >
        {REACTIONS.map(({ emoji, label }) => (
          <button
            key={label}
            type="button"
            aria-label={label}
            disabled={cooling}
            onClick={() => handle(emoji)}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xl transition hover:bg-brand-stroke/10 active:scale-90 disabled:opacity-40"
          >
            <span aria-hidden>{emoji}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
