import Avatar from "./Avatar";
import type { ActiveReaction } from "../lib/types";

/**
 * Full-screen decorative layer for the host display. Each reaction spawns near
 * the bottom and drifts upward while fading.
 *
 * `pointer-events-none` is load-bearing: the layer covers the entire host UI, so
 * without it every click would land here instead of the page underneath.
 * `aria-hidden` because this is ambient decoration on a screen nobody navigates.
 */
export default function ReactionOverlay({ reactions }: { reactions: ActiveReaction[] }) {
  return (
    <div className="pointer-events-none fixed inset-0 z-30 overflow-hidden" aria-hidden>
      {reactions.map((r) => (
        // w-40 / -ml-20 is an exact half, so centring costs no fractional pixel.
        // A percentage translate would land on .5px and soften the text.
        <div
          key={r.key}
          data-reaction
          style={{ left: `${r.xPct}%` }}
          className="absolute bottom-0 -ml-20 flex w-40 animate-float-up flex-col items-center gap-1"
        >
          <span className="text-5xl leading-none">{r.emoji}</span>
          <div className="flex max-w-full items-center gap-1.5 rounded-full border border-brand-stroke-secondary bg-brand-card-bg py-0.5 pl-0.5 pr-2.5 luxury-shadow">
            <Avatar config={r.avatar_config} size={32} />
            <span className="truncate font-sans text-sm font-semibold text-brand-text-primary">
              {r.name}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}
