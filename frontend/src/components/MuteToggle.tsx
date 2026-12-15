import { useState } from "react";
import { isMuted, setMuted } from "../lib/sound";

export default function MuteToggle({
  className, dark = false,
}: { className?: string; dark?: boolean }) {
  const [muted, setMutedState] = useState(() => isMuted());

  function toggle() {
    const next = !muted;
    setMuted(next);
    setMutedState(next);
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={muted ? "Unmute sound" : "Mute sound"}
      aria-pressed={muted}
      className={[
        "flex h-10 w-10 shrink-0 items-center justify-center rounded-full border luxury-shadow transition active:scale-90",
        dark
          ? "border-brand-stroke/40 bg-brand-card-bg/80 text-brand-text-primary hover:bg-brand-card-bg"
          : "border-brand-stroke-secondary bg-brand-card-bg text-brand-text-primary hover:border-brand-stroke",
        className ?? "",
      ].join(" ")}
    >
      {muted ? "🔇" : "🔊"}
    </button>
  );
}
