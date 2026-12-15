import StatusPill from "./StatusPill";

export default function StreakBadge({ streak, className }: { streak: number; className?: string }) {
  if (streak < 2) return null;
  return (
    <StatusPill variant="accent" className={className}>
      <span aria-label={`on fire, streak ${streak}`}>🔥 on fire ×{streak}</span>
    </StatusPill>
  );
}
