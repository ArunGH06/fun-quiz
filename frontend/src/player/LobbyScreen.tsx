import Avatar from "../components/Avatar";
import type { Snapshot } from "../lib/types";

export default function LobbyScreen({ snapshot }: { snapshot: Extract<Snapshot, { phase: "lobby" }> }) {
  const { pin, quiz_title, players } = snapshot;
  return (
    <div className="mx-auto flex min-h-full max-w-md flex-col items-center gap-6 p-5 text-center animate-fade-in">
      <div className="card w-full p-6">
        <p className="label-eyebrow">You're in ✦</p>
        <h1 className="mt-1 font-serif text-2xl font-semibold tracking-tight text-brand-text-primary">{quiz_title}</h1>
        <div className="mt-4">
          <p className="label-eyebrow">Game PIN</p>
          <p className="font-serif text-5xl font-semibold tracking-widest lining-nums tabular-nums text-brand-stroke">{pin}</p>
        </div>
      </div>
      <p className="flex items-center gap-2 text-lg font-semibold text-brand-text-secondary">
        <span className="h-2 w-2 animate-shimmer rounded-full bg-brand-stroke" aria-hidden />
        Waiting for the quiz master to start…
      </p>
      <p className="font-semibold text-brand-text-primary">{players.length} player{players.length === 1 ? "" : "s"} in</p>
      <div className="grid w-full grid-cols-3 gap-4 sm:grid-cols-4">
        {players.map((p, i) => (
          <div key={`${p.name}-${i}`} className="flex flex-col items-center gap-1 animate-pop-in">
            <Avatar config={p.avatar_config} size={64} />
            <span className="max-w-full truncate text-xs font-semibold text-brand-text-primary">{p.name}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
