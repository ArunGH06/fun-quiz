import Countdown from "../components/Countdown";
import type { Snapshot } from "../lib/types";

type QuestionSnapshot = Extract<Snapshot, { phase: "question_active" }>;

const SHAPES = ["▲", "◆", "●", "■"];
const COLORS = ["bg-ans-red", "bg-ans-blue", "bg-ans-yellow", "bg-ans-green"];

export default function HostQuestion({ snapshot }: { snapshot: QuestionSnapshot }) {
  const { question, remaining_ms } = snapshot;
  return (
    <div className="flex min-h-screen flex-col items-center gap-8 bg-brand-bg p-8 animate-fade-in">
      <div className="label-eyebrow text-lg">
        Question {question.index + 1} / {question.total}
      </div>
      <h1 className="max-w-5xl text-center font-serif text-5xl font-semibold tracking-tight leading-tight text-brand-text-primary sm:text-6xl">{question.text}</h1>
      <div className="card w-full max-w-2xl p-4">
        <Countdown key={question.index} totalMs={question.time_limit_ms} initialRemainingMs={remaining_ms} />
      </div>
      <div className="grid w-full max-w-4xl grid-cols-2 gap-6">
        {question.options.map((opt) => (
          <div
            key={opt.index}
            className={`flex min-h-[120px] items-center gap-4 rounded-2xl p-6 text-white luxury-shadow ${COLORS[opt.index]}`}
          >
            <span className="text-5xl font-semibold">{SHAPES[opt.index]}</span>
            <span className="text-3xl font-semibold leading-tight">{opt.text}</span>
          </div>
        ))}
      </div>
      <div className="text-2xl font-semibold text-brand-text-secondary">🙋 Answers coming in…</div>
    </div>
  );
}
