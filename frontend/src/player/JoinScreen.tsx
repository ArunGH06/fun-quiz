import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import AvatarBuilder from "./AvatarBuilder";
import { randomConfig } from "../lib/avatar";
import type { AvatarConfig } from "../lib/types";

export default function JoinScreen({ onJoin }: { onJoin: (pin: string, name: string, cfg: AvatarConfig) => Promise<boolean> }) {
  const [params] = useSearchParams();
  const [pin, setPin] = useState(params.get("pin") ?? "");
  const [name, setName] = useState("");
  const [cfg, setCfg] = useState<AvatarConfig>(() => randomConfig());
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const valid = useMemo(() => pin.trim().length >= 4 && name.trim().length >= 1, [pin, name]);

  async function submit() {
    setBusy(true); setFailed(false);
    const ok = await onJoin(pin.trim(), name.trim(), cfg);
    if (!ok) { setFailed(true); setBusy(false); }
  }

  return (
    <div className="mx-auto flex min-h-full max-w-md flex-col gap-5 p-5 animate-fade-in">
      <div className="pt-4 text-center">
        <p className="label-eyebrow">Live Quiz</p>
        <h1 className="mt-1 font-serif text-4xl font-semibold tracking-tight text-brand-text-primary">
          Fun Quiz <span className="text-brand-stroke">✦</span>
        </h1>
      </div>
      <input value={pin} onChange={(e) => setPin(e.target.value)} inputMode="numeric"
        placeholder="Game PIN"
        className="input-field p-4 text-center text-2xl font-semibold tracking-widest" />
      <input value={name} onChange={(e) => setName(e.target.value)} maxLength={20}
        placeholder="Your name"
        className="input-field p-4 text-center text-xl font-semibold" />
      <div className="card p-5">
        <p className="label-eyebrow mb-3 text-center">Pick your look ✦</p>
        <AvatarBuilder value={cfg} onChange={setCfg} />
      </div>
      {failed && <p className="text-center font-semibold text-brand-error">Couldn't join — check the PIN.</p>}
      <button disabled={!valid || busy} onClick={submit}
        className="btn-primary p-4 text-xl">
        {busy ? "Joining…" : "Join game"}
      </button>
    </div>
  );
}
