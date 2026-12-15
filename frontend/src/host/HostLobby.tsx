import Avatar from "../components/Avatar";
import QRPanel from "../components/QRPanel";
import type { Snapshot } from "../lib/types";

type LobbySnapshot = Extract<Snapshot, { phase: "lobby" }>;

export default function HostLobby({ snapshot }: { snapshot: LobbySnapshot }) {
  const { pin, quiz_title, players } = snapshot;
  return (
    <div className="flex min-h-screen flex-col items-center gap-8 bg-brand-bg p-8 animate-fade-in">
      <h1 className="text-center font-serif text-4xl font-semibold tracking-tight text-brand-text-primary sm:text-5xl">
        {quiz_title} <span className="text-brand-stroke">✦</span>
      </h1>
      <QRPanel pin={pin} />
      <div className="font-serif text-3xl font-semibold text-brand-text-primary">
        {players.length} {players.length === 1 ? "player" : "players"} in the room
      </div>
      <div className="flex w-full max-w-5xl flex-wrap items-start justify-center gap-4 overflow-y-auto">
        {players.map((p, i) => (
          <div
            key={`${p.name}-${i}`}
            className="card flex animate-pop-in flex-col items-center gap-2 p-3"
            style={{ animationDelay: `${Math.min(i, 20) * 30}ms` }}
          >
            <Avatar config={p.avatar_config} size={72} />
            <span className="max-w-[8rem] truncate text-center text-lg font-semibold text-brand-text-primary">{p.name}</span>
          </div>
        ))}
        {players.length === 0 && (
          <div className="text-xl font-semibold text-brand-text-secondary">Waiting for players to join…</div>
        )}
      </div>
    </div>
  );
}
