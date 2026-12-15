import type { ReactNode } from "react";
import { useGame } from "../lib/useGame";
import MuteToggle from "../components/MuteToggle";
import ReactionBar from "../components/ReactionBar";
import JoinScreen from "./JoinScreen";
import LobbyScreen from "./LobbyScreen";
import QuestionScreen from "./QuestionScreen";
import RevealScreen from "./RevealScreen";
import RankScreen from "./RankScreen";
import FinalScreen from "./FinalScreen";

export default function PlayerApp() {
  const { snapshot, joined, join, answer, react } = useGame();

  if (!joined) return <JoinScreen onJoin={join} />;
  if (!snapshot) return <Centered>Connecting…</Centered>;

  const canReact = snapshot.phase !== "ended";

  return (
    // pb-28 reserves room for the fixed bar so it never covers the last answer
    // tile on QuestionScreen.
    <div className={`relative min-h-full animate-fade-in ${canReact ? "pb-28" : ""}`}>
      <MuteToggle className="absolute right-3 top-3 z-10" />
      <PlayerPhase snapshot={snapshot} answer={answer} />
      {canReact && (
        <ReactionBar
          onReact={react}
          className="fixed inset-x-0 bottom-3 z-20 mx-auto w-fit max-w-[calc(100%-1.5rem)]"
        />
      )}
    </div>
  );
}

function PlayerPhase({
  snapshot, answer,
}: { snapshot: NonNullable<ReturnType<typeof useGame>["snapshot"]>; answer: (i: number) => Promise<boolean> }) {
  switch (snapshot.phase) {
    case "lobby": return <LobbyScreen snapshot={snapshot} />;
    case "question_active": return <QuestionScreen snapshot={snapshot} onAnswer={answer} />;
    case "question_reveal": return <RevealScreen snapshot={snapshot} />;
    case "leaderboard": return <RankScreen snapshot={snapshot} />;
    case "final_podium": return <FinalScreen snapshot={snapshot} />;
    case "ended": return <Centered>Thanks for playing! 🎉</Centered>;
  }
}

export function Centered({ children }: { children: ReactNode }) {
  return <div className="flex min-h-full items-center justify-center p-6 font-serif text-2xl font-semibold text-brand-text-secondary">{children}</div>;
}
