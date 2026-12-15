import Avatar from "../components/Avatar";
import { AVATAR_OPTIONS, randomConfig } from "../lib/avatar";
import type { AvatarConfig } from "../lib/types";

const LABELS: Record<string, string> = {
  top: "Hair / Hat", hairColor: "Hair color", accessories: "Glasses",
  facialHair: "Facial hair", clothing: "Outfit", clothesColor: "Outfit color",
  eyes: "Eyes", mouth: "Mouth", skinColor: "Skin",
};

function cycle(values: string[], current: string, dir: 1 | -1): string {
  const i = Math.max(0, values.indexOf(current));
  return values[(i + dir + values.length) % values.length];
}

export default function AvatarBuilder({
  value, onChange,
}: { value: AvatarConfig; onChange: (c: AvatarConfig) => void }) {
  return (
    <div className="flex flex-col items-center gap-4">
      <div className="rounded-full bg-brand-card-bg p-1 ring-2 ring-brand-stroke/40">
        <Avatar config={value} size={140} />
      </div>
      <button
        type="button"
        onClick={() => onChange(randomConfig())}
        className="btn-secondary rounded-full px-5 py-2 luxury-shadow"
      >🎲 Randomize</button>
      <div className="grid w-full max-w-sm grid-cols-1 gap-2">
        {Object.entries(AVATAR_OPTIONS).map(([key, values]) => (
          <div key={key} className="flex items-center justify-between rounded-xl border border-brand-stroke-secondary bg-brand-card-bg px-3 py-2">
            <span className="text-sm font-semibold text-brand-text-secondary">{LABELS[key]}</span>
            <div className="flex items-center gap-2">
              <button type="button" aria-label={`previous ${LABELS[key]}`}
                onClick={() => onChange({ ...value, [key]: cycle(values, value[key], -1) })}
                className="h-8 w-8 rounded-full bg-brand-header-bg font-semibold text-brand-text-primary transition hover:bg-brand-stroke/20 active:scale-90">◀</button>
              <button type="button" aria-label={`next ${LABELS[key]}`}
                onClick={() => onChange({ ...value, [key]: cycle(values, value[key], 1) })}
                className="h-8 w-8 rounded-full bg-brand-header-bg font-semibold text-brand-text-primary transition hover:bg-brand-stroke/20 active:scale-90">▶</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
