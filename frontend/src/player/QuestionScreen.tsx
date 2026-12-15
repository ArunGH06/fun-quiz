import { useEffect, useRef, useState } from "react";
import AnswerTile from "../components/AnswerTile";
import Countdown from "../components/Countdown";
import { sfx } from "../lib/sound";
import type { Snapshot } from "../lib/types";

type QuestionSnapshot = Extract<Snapshot, { phase: "question_active" }>;

export default function QuestionScreen({
  snapshot, onAnswer,
}: { snapshot: QuestionSnapshot; onAnswer: (index: number) => Promise<boolean> }) {
  const { question, remaining_ms, you } = snapshot;
  const [pickedLocally, setPickedLocally] = useState<number | null>(null);
  const indexRef = useRef(question.index);
  useEffect(() => { indexRef.current = question.index; }, [question.index]);

  // Capture the remaining time at the moment this question first appears; used
  // to seed the local tick clock. Re-broadcasts within the same question must
  // not restart it, so it's keyed only on question.index.
  const seededRemainingRef = useRef(remaining_ms);

  // Reset local "picked" state and re-seed the tick clock on a new question.
  useEffect(() => {
    setPickedLocally(null);
    seededRemainingRef.current = remaining_ms;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question.index]);

  // A tick sound during the final 3 seconds, ticked locally from the seeded
  // remaining time. Depends only on question.index so an unrelated snapshot
  // (someone else answering/joining) doesn't restart it.
  useEffect(() => {
    const start = Date.now();
    const seeded = seededRemainingRef.current;
    const played = new Set<number>();
    const id = setInterval(() => {
      const left = seeded - (Date.now() - start);
      const secondsLeft = Math.ceil(left / 1000);
      if (secondsLeft > 0 && secondsLeft <= 3 && !played.has(secondsLeft)) {
        played.add(secondsLeft);
        sfx.tick();
      }
    }, 100);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question.index]);

  const answered = Boolean(you?.answered) || pickedLocally !== null;

  async function handlePick(index: number) {
    if (answered) return;
    setPickedLocally(index);
    const recorded = await onAnswer(index);
    // Lost on the way (connection dropped): let them tap again. Only undo this
    // question's pick, in case the next one has already started.
    if (!recorded && indexRef.current === question.index) setPickedLocally(null);
  }

  return (
    <div className="mx-auto flex min-h-full max-w-md flex-col gap-4 p-4 animate-fade-in">
      <div className="flex items-center justify-between text-sm font-semibold text-brand-text-secondary">
        <span className="label-eyebrow">Question {question.index + 1} / {question.total}</span>
      </div>
      <h1 className="text-center font-serif text-2xl font-semibold tracking-tight leading-tight text-brand-text-primary">{question.text}</h1>
      <Countdown key={question.index} totalMs={question.time_limit_ms} initialRemainingMs={remaining_ms} />
      <div className="grid grid-cols-2 gap-3">
        {question.options.map((opt) => (
          <AnswerTile
            key={opt.index}
            index={opt.index}
            text={opt.text}
            disabled={answered}
            onClick={() => handlePick(opt.index)}
          />
        ))}
      </div>
      {answered && (
        <p className="text-center text-xl font-semibold text-brand-success">Answer locked ✦</p>
      )}
    </div>
  );
}
