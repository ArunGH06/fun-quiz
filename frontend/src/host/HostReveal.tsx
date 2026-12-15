import DistributionBar from "../components/DistributionBar";
import type { Snapshot } from "../lib/types";

type RevealSnapshot = Extract<Snapshot, { phase: "question_reveal" }>;

const SHAPES = ["▲", "◆", "●", "■"];

export default function HostReveal({ snapshot }: { snapshot: RevealSnapshot }) {
  const { correct_option_index, distribution } = snapshot;
  const total = distribution.reduce((a, b) => a + b, 0);
  return (
    <div className="flex min-h-screen flex-col items-center gap-8 bg-brand-bg p-8 animate-fade-in">
      <div className="rounded-full bg-brand-stroke-dark px-8 py-3 font-serif text-3xl font-bold uppercase tracking-wide text-white luxury-shadow-lift">
        ✓ Correct answer: {SHAPES[correct_option_index]}
      </div>
      <div className="card w-full max-w-3xl p-6">
        <DistributionBar distribution={distribution} correctIndex={correct_option_index} />
      </div>
      <div className="text-xl font-semibold text-brand-text-secondary">{total} {total === 1 ? "answer" : "answers"} received</div>
    </div>
  );
}
