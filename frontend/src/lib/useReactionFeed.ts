import { useEffect, useRef, useState } from "react";
import { onReaction } from "./socket";
import { MAX_VISIBLE_REACTIONS, REACTION_TTL_MS } from "./reactions";
import type { ActiveReaction, LiveReaction } from "./types";

/**
 * Holds the reactions currently animating on the host screen.
 *
 * Each arrival self-expires after REACTION_TTL_MS, so the list drains on its
 * own with no cleanup pass. Reactions are never read back from a snapshot — a
 * host reconnecting mid-game correctly sees no backlog.
 */
export function useReactionFeed(): ActiveReaction[] {
  const [reactions, setReactions] = useState<ActiveReaction[]>([]);
  // Monotonic counter: `player_id + emoji` is not unique, since the same player
  // can send the same emoji again once their cooldown expires.
  const seq = useRef(0);
  const timers = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

  useEffect(() => {
    // Captured once so the cleanup closes over this exact Set rather than
    // re-reading `.current` after unmount.
    const pending = timers.current;

    const off = onReaction((incoming: LiveReaction) => {
      const key = `r${seq.current++}`;
      const item: ActiveReaction = {
        ...incoming,
        key,
        // Whole numbers only, and off the extreme edges so the fixed-width
        // label stays on screen.
        xPct: Math.round(10 + Math.random() * 80),
      };
      setReactions((prev) => [...prev, item].slice(-MAX_VISIBLE_REACTIONS));

      const timer = setTimeout(() => {
        pending.delete(timer);
        setReactions((prev) => prev.filter((r) => r.key !== key));
      }, REACTION_TTL_MS);
      pending.add(timer);
    });

    return () => {
      off();
      for (const timer of pending) clearTimeout(timer);
      pending.clear();
    };
  }, []);

  return reactions;
}
