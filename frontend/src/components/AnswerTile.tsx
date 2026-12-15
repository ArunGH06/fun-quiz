const SHAPES = ["▲", "◆", "●", "■"];
const COLORS = ["bg-ans-red", "bg-ans-blue", "bg-ans-yellow", "bg-ans-green"];
const LETTERS = ["A", "B", "C", "D"];

export default function AnswerTile({
  index, text, onClick, disabled, state,
}: { index: number; text: string; onClick: () => void; disabled?: boolean; state?: "correct" | "wrong" }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={`Option ${LETTERS[index]}: ${text}`}
      className={[
        "flex min-h-[96px] flex-col items-center justify-center gap-1 rounded-2xl p-4 text-white luxury-shadow transition",
        COLORS[index],
        disabled ? "opacity-40" : "active:scale-95",
        state === "correct" ? "ring-4 ring-brand-stroke outline outline-4 outline-brand-stroke" : "",
        state === "wrong" ? "opacity-30" : "",
      ].join(" ")}
    >
      <span className="text-3xl font-semibold">{SHAPES[index]}</span>
      <span className="flex items-center gap-1 text-xs font-bold uppercase tracking-wide opacity-80">
        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/25">{LETTERS[index]}</span>
        {state === "correct" && <span aria-hidden>✓</span>}
        {state === "wrong" && <span aria-hidden>✗</span>}
      </span>
      <span className="text-lg font-semibold leading-tight">{text}</span>
    </button>
  );
}
