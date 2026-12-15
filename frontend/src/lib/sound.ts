let ctx: AudioContext | null = null;
const MUTE_KEY = "fun_quiz_muted";

export function isMuted(): boolean { return localStorage.getItem(MUTE_KEY) === "1"; }
export function setMuted(m: boolean) { localStorage.setItem(MUTE_KEY, m ? "1" : "0"); }

function tone(freq: number, durMs: number, type: OscillatorType = "sine", when = 0) {
  if (isMuted()) return;
  try {
    ctx = ctx || new AudioContext();
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type; osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(0.2, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + durMs / 1000);
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(t0); osc.stop(t0 + durMs / 1000);
  } catch { /* audio not available */ }
}

export const sfx = {
  tick: () => tone(880, 60, "square"),
  correct: () => { tone(660, 120); tone(990, 160, "sine", 0.1); },
  wrong: () => tone(160, 260, "sawtooth"),
  fanfare: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 220, "triangle", i * 0.12)),
};
