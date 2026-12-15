import { useState } from "react";
import { adminPasscode } from "../lib/adminSession";
import { api, ApiError } from "../lib/api";

export default function PasscodeGate({ onUnlock }: { onUnlock: (passcode: string) => void }) {
  const [passcode, setPasscode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    const trimmed = passcode.trim();
    if (!trimmed) return;
    setBusy(true);
    setError(null);
    try {
      await api.checkPasscode(trimmed);
    } catch (e) {
      const wrong = e instanceof ApiError && e.status === 403;
      setError(wrong ? "Wrong passcode." : e instanceof ApiError ? e.detail : "Can't reach the server.");
      setBusy(false);
      return;
    }
    adminPasscode.set(trimmed);
    onUnlock(trimmed);
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-brand-bg p-6">
      <h1 className="font-serif text-4xl font-semibold tracking-tight text-brand-text-primary">
        Fun Quiz <span className="text-brand-stroke">✦</span> Admin
      </h1>
      <form
        className="card flex w-full max-w-xs flex-col gap-4 p-6"
        onSubmit={(e) => { e.preventDefault(); void submit(); }}
      >
        <input
          type="password"
          value={passcode}
          onChange={(e) => setPasscode(e.target.value)}
          placeholder="Admin passcode"
          autoFocus
          className="input-field p-4 text-center text-xl font-semibold tracking-widest"
        />
        {error && <p role="alert" className="text-center font-semibold text-brand-error">{error}</p>}
        <button
          type="submit"
          disabled={!passcode.trim() || busy}
          className="btn-primary p-4 text-xl"
        >
          Unlock
        </button>
      </form>
    </div>
  );
}
