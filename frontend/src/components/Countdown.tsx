import { useEffect, useRef, useState } from "react";

/**
 * Purely visual countdown bar. Seeds ONCE from `initialRemainingMs` when it
 * mounts and ticks down locally against the fixed `totalMs` baseline. It does
 * NOT reset when new props arrive — the parent gives it a `key` per question,
 * so it restarts only when the question changes, never when an unrelated
 * snapshot (someone answering, joining, or reconnecting) is re-broadcast.
 */
export default function Countdown({
  totalMs,
  initialRemainingMs,
}: { totalMs: number; initialRemainingMs: number }) {
  const [remaining, setRemaining] = useState(() =>
    Math.max(0, Math.min(initialRemainingMs, totalMs)),
  );
  const totalRef = useRef(totalMs);

  useEffect(() => {
    // Measured against the clock, not by counting ticks: browsers pause timers
    // on a locked phone, and the bar must be right when it wakes.
    const deadline = Date.now() + Math.max(0, Math.min(initialRemainingMs, totalMs));
    const interval = setInterval(() => {
      setRemaining(Math.max(0, deadline - Date.now()));
    }, 100);
    return () => clearInterval(interval);
    // Seeds once per mount, as described above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const base = totalRef.current > 0 ? totalRef.current : 1;
  const pct = Math.max(0, Math.min(100, (remaining / base) * 100));
  const seconds = Math.ceil(remaining / 1000);
  const urgent = pct < 25;

  return (
    <div className="w-full">
      <div className="mb-1 flex items-center justify-between text-sm font-semibold text-brand-text-secondary">
        <span>Time left</span>
        <span className={urgent ? "text-brand-error" : ""}>{seconds}s</span>
      </div>
      <div className="h-4 w-full overflow-hidden rounded-full bg-brand-stroke-secondary">
        <div
          className={`h-full rounded-full transition-[width] duration-100 ease-linear ${urgent ? "bg-brand-error" : "bg-brand-stroke"}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
