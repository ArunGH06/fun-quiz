import { useEffect, useState } from "react";
import { Hash, PlayCircle, Radio, Trophy } from "lucide-react";
import { api, ApiError } from "../lib/api";
import { useAdminControl } from "../lib/useAdminControl";
import StatusPill from "../components/StatusPill";
import type { QuizSummary } from "../lib/quizTypes";

const PHASE_LABELS: Record<string, string> = {
  lobby: "Lobby",
  question_active: "Question live",
  question_reveal: "Reveal",
  leaderboard: "Leaderboard",
  final_podium: "Final podium",
  ended: "Ended",
};

export default function GameControl({
  passcode, preselectedQuizId,
}: { passcode: string; preselectedQuizId: number | null }) {
  const { pin, snapshot, error, createGame, start, reveal, leaderboard, next, end, newGame } = useAdminControl(passcode);

  if (!pin) return <QuizPicker preselectedQuizId={preselectedQuizId} onStart={createGame} error={error} />;

  const phaseLabel = snapshot ? (PHASE_LABELS[snapshot.phase] ?? snapshot.phase) : "Connecting…";

  return (
    <div className="space-y-8">
      <div className="card flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <p className="label-eyebrow flex items-center gap-2">
            <Hash className="h-4 w-4 text-brand-stroke" aria-hidden /> Game PIN
          </p>
          <p className="mt-1 font-serif text-5xl font-semibold lining-nums tabular-nums text-brand-stroke">{pin}</p>
        </div>
        <a
          href={`/host?pin=${pin}`}
          target="_blank" rel="noreferrer"
          className="btn-secondary px-4 py-2 luxury-shadow"
        >
          Open Host screen ↗
        </a>
      </div>

      {error && <p className="font-semibold text-brand-error">{error}</p>}

      <div className="card p-6">
        <div className="section-divider flex items-center gap-3">
          <h3 className="flex items-center gap-2 font-serif text-lg font-bold tracking-tight text-brand-text-primary">
            <Radio className="h-4 w-4 text-brand-stroke" aria-hidden /> Phase
          </h3>
          <StatusPill variant="accent">{phaseLabel}</StatusPill>
        </div>
        <Controls
          phase={snapshot?.phase}
          playerCount={snapshot && snapshot.phase === "lobby" ? snapshot.players.length : undefined}
          onStart={start}
          onReveal={reveal}
          onLeaderboard={leaderboard}
          onNext={next}
          onEnd={end}
          onNewGame={newGame}
        />
      </div>

      {snapshot && (snapshot.phase === "leaderboard" || snapshot.phase === "final_podium") && (
        <div className="card p-6">
          <h3 className="section-divider flex items-center gap-2 font-serif text-lg font-bold tracking-tight text-brand-text-primary">
            <Trophy className="h-4 w-4 text-brand-stroke" aria-hidden /> Leaderboard
          </h3>
          <MiniLeaderboard rows={snapshot.leaderboard.slice(0, 8)} />
        </div>
      )}
    </div>
  );
}

function MiniLeaderboard({ rows }: { rows: { rank: number; name: string; total_score: number; streak: number }[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left">
        <thead>
          <tr className="border-b border-brand-stroke-secondary">
            <th className="label-eyebrow py-2 pr-3">Rank</th>
            <th className="label-eyebrow py-2 pr-3">Player</th>
            <th className="label-eyebrow py-2 pr-3 text-right">Streak</th>
            <th className="label-eyebrow py-2 text-right">Score</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-brand-stroke-secondary">
          {rows.map((row) => (
            <tr key={row.rank}>
              <td className="py-2 pr-3 font-sans font-semibold tabular-nums text-brand-text-secondary">{row.rank}</td>
              <td className="py-2 pr-3 font-sans font-semibold text-brand-text-primary">{row.name}</td>
              <td className="py-2 pr-3 text-right font-sans text-sm text-brand-text-secondary">{row.streak > 1 ? `🔥×${row.streak}` : "—"}</td>
              <td className="py-2 text-right font-sans font-semibold tabular-nums text-brand-stroke-dark">{row.total_score}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Controls({
  phase, playerCount, onStart, onReveal, onLeaderboard, onNext, onEnd, onNewGame,
}: {
  phase: string | undefined;
  playerCount?: number;
  onStart: () => void; onReveal: () => void; onLeaderboard: () => void; onNext: () => void; onEnd: () => void;
  onNewGame: () => void;
}) {
  const primary = "btn-primary px-5 py-3";
  const secondary = "btn-secondary px-5 py-3";
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button className={phase === "lobby" ? primary : secondary} disabled={phase !== "lobby"} onClick={onStart}>
        Start{typeof playerCount === "number" ? ` (${playerCount} joined)` : ""}
      </button>
      <button className={phase === "question_active" ? primary : secondary} disabled={phase !== "question_active"} onClick={onReveal}>
        Reveal now
      </button>
      <button className={phase === "question_reveal" ? primary : secondary} disabled={phase !== "question_reveal"} onClick={onLeaderboard}>
        Show leaderboard
      </button>
      <button className={phase === "leaderboard" ? primary : secondary} disabled={phase !== "leaderboard"} onClick={onNext}>
        Next question ▸ (Finish on last)
      </button>
      <button
        className="btn-danger px-5 py-3"
        disabled={!phase || phase === "ended"}
        onClick={onEnd}
      >
        End game
      </button>
      <button
        className={secondary}
        disabled={phase !== "final_podium" && phase !== "ended"}
        onClick={onNewGame}
      >
        New game
      </button>
    </div>
  );
}

function QuizPicker({
  preselectedQuizId, onStart, error,
}: { preselectedQuizId: number | null; onStart: (quizId: number) => void; error: string | null }) {
  const [quizzes, setQuizzes] = useState<QuizSummary[] | null>(null);
  const [selected, setSelected] = useState<number | null>(preselectedQuizId);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    api.listQuizzes()
      .then((qs) => {
        setQuizzes(qs);
        if (selected === null && qs.length > 0) setSelected(qs[0].id);
      })
      .catch((e) => setLoadError(e instanceof ApiError ? e.detail : "Failed to load quizzes"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (preselectedQuizId !== null) setSelected(preselectedQuizId);
  }, [preselectedQuizId]);

  return (
    <div className="card flex flex-col gap-4 p-6">
      <h2 className="flex items-center gap-2 font-serif text-2xl font-semibold tracking-tight text-brand-text-primary">
        <PlayCircle className="h-5 w-5 text-brand-stroke" aria-hidden /> Run a game
      </h2>
      {loadError && <p className="font-semibold text-brand-error">{loadError}</p>}
      {quizzes?.length === 0 && <p className="text-brand-text-secondary">Create a quiz first, then come back here.</p>}
      {quizzes && quizzes.length > 0 && (
        <select
          value={selected ?? ""}
          onChange={(e) => setSelected(Number(e.target.value))}
          className="input-field p-3 font-semibold"
        >
          {quizzes.map((q) => (
            <option key={q.id} value={q.id}>{q.title} ({q.question_count} questions)</option>
          ))}
        </select>
      )}
      {error && <p className="font-semibold text-brand-error">{error}</p>}
      <button
        disabled={selected === null}
        onClick={() => selected !== null && onStart(selected)}
        className="btn-primary px-6 py-3"
      >
        Start new game
      </button>
    </div>
  );
}
