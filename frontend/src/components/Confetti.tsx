import { useEffect } from "react";
import confetti from "canvas-confetti";

/** True in real browsers; false in jsdom / environments without a working 2D canvas. */
function canRenderConfetti(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext && canvas.getContext("2d"));
  } catch {
    return false;
  }
}

/** Fires a few staggered confetti bursts on mount. Renders nothing itself. */
export default function Confetti() {
  useEffect(() => {
    if (!canRenderConfetti()) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const bursts = [
      { delay: 0, particleCount: 90, spread: 70, origin: { y: 0.6 } },
      { delay: 200, particleCount: 60, angle: 60, spread: 55, origin: { x: 0, y: 0.7 } },
      { delay: 350, particleCount: 60, angle: 120, spread: 55, origin: { x: 1, y: 0.7 } },
    ];
    for (const { delay, ...opts } of bursts) {
      timers.push(
        setTimeout(() => {
          try {
            void confetti(opts);
          } catch {
            /* confetti not available */
          }
        }, delay)
      );
    }
    return () => timers.forEach(clearTimeout);
  }, []);

  return null;
}
