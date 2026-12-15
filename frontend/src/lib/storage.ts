const KEY = "fun_quiz_identity";
export interface Identity { pin: string; playerId: string; rejoinToken: string; }

export function saveIdentity(id: Identity) { localStorage.setItem(KEY, JSON.stringify(id)); }
export function loadIdentity(): Identity | null {
  const raw = localStorage.getItem(KEY);
  if (!raw) return null;
  try { return JSON.parse(raw) as Identity; } catch { return null; }
}
export function clearIdentity() { localStorage.removeItem(KEY); }
