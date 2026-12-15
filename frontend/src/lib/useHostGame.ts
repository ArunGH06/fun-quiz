import { useEffect, useState } from "react";
import { emitAck, onConnect, onGameState } from "./socket";
import type { Snapshot } from "./types";

export function useHostGame(pin: string | null) {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  useEffect(() => {
    if (!pin) return;
    const offState = onGameState(setSnapshot);
    const offConnect = onConnect(() => { void emitAck("host:register", { pin }); });
    return () => { offState(); offConnect(); };
  }, [pin]);
  return snapshot;
}
