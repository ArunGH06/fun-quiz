import { useState, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { useHostGame } from "../lib/useHostGame";
import { useReactionFeed } from "../lib/useReactionFeed";
import MuteToggle from "../components/MuteToggle";
import ReactionOverlay from "../components/ReactionOverlay";
import HostLobby from "./HostLobby";
import HostQuestion from "./HostQuestion";
import HostReveal from "./HostReveal";
import HostLeaderboard from "./HostLeaderboard";
import HostFinal from "./HostFinal";

export default function HostApp() {
  const [params, setParams] = useSearchParams();
  const pin = params.get("pin");

  if (!pin) return <PinEntry onSubmit={(p) => setParams({ pin: p })} />;

  return <HostGame pin={pin} />;
}

function HostGame({ pin }: { pin: string }) {
  const snapshot = useHostGame(pin);
  // Mounted at the shell level, not per phase: because the overlay floats above
  // the page rather than reserving layout space, one mount covers lobby,
  // question, reveal, leaderboard and podium with no per-phase work.
  const reactions = useReactionFeed();

  if (!snapshot) {
    return <Centered>Connecting to game {pin}…</Centered>;
  }

  return (
    <div className="relative min-h-screen bg-brand-bg animate-fade-in">
      <MuteToggle className="absolute right-4 top-4 z-10" />
      <HostPhase snapshot={snapshot} />
      <ReactionOverlay reactions={reactions} />
    </div>
  );
}

function HostPhase({ snapshot }: { snapshot: NonNullable<ReturnType<typeof useHostGame>> }) {
  switch (snapshot.phase) {
    case "lobby": return <HostLobby snapshot={snapshot} />;
    case "question_active": return <HostQuestion snapshot={snapshot} />;
    case "question_reveal": return <HostReveal snapshot={snapshot} />;
    case "leaderboard": return <HostLeaderboard snapshot={snapshot} />;
    case "final_podium": return <HostFinal snapshot={snapshot} />;
    case "ended": return <Centered>Thanks for playing! 🎉</Centered>;
  }
}

function PinEntry({ onSubmit }: { onSubmit: (pin: string) => void }) {
  const [pin, setPin] = useState("");
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-brand-bg p-6">
      <h1 className="font-serif text-5xl font-semibold tracking-tight text-brand-text-primary">
        Fun Quiz <span className="text-brand-stroke">✦</span> Host
      </h1>
      <form
        className="flex flex-col items-center gap-4"
        onSubmit={(e) => { e.preventDefault(); if (pin.trim()) onSubmit(pin.trim()); }}
      >
        <input
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          inputMode="numeric"
          placeholder="Game PIN"
          autoFocus
          className="input-field p-5 text-center text-3xl font-semibold tracking-widest"
        />
        <button
          type="submit"
          disabled={!pin.trim()}
          className="btn-primary px-8 py-4 text-2xl"
        >
          Show game
        </button>
      </form>
    </div>
  );
}

export function Centered({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-brand-bg p-8 text-center font-serif text-4xl font-semibold text-brand-text-primary">
      {children}
    </div>
  );
}
