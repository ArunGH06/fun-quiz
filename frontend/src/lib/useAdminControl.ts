import { useCallback, useEffect, useState } from "react";
import { adminPin } from "./adminSession";
import { api } from "./api";
import { emitAck, onConnect, onGameState } from "./socket";
import type { Snapshot } from "./types";

export function useAdminControl(passcode: string) {
  const [pin, setPin] = useState<string | null>(() => adminPin.get());
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [error, setError] = useState<string | null>(null);

  const forgetGame = useCallback(() => {
    adminPin.clear();
    setPin(null);
    setSnapshot(null);
  }, []);

  useEffect(() => {
    if (!pin) return;
    let current = true;
    // This socket stays in the rooms of earlier games, so ignore their updates.
    const offState = onGameState((s) => { if (s.pin === pin) setSnapshot(s); });
    const offConnect = onConnect(async () => {
      const ack = await emitAck<{ ok: boolean; reason?: string }>("admin:register", { pin, passcode });
      if (!current || !ack || ack.ok) return;
      if (ack.reason === "no_game") forgetGame();
      else setError("could not control this game (check passcode)");
    });
    return () => { current = false; offState(); offConnect(); };
  }, [pin, passcode, forgetGame]);

  const createGame = useCallback(async (quizId: number) => {
    setError(null);
    try {
      const { pin: newPin } = await api.createGame(quizId);
      adminPin.set(newPin);
      setPin(newPin);
    } catch (e: any) { setError(e.message ?? "could not create game"); }
  }, []);

  const action = useCallback((event: string) => async () => {
    if (!pin) return;
    const ack = await emitAck<{ ok: boolean }>(event, { pin, passcode });
    if (!ack) setError("no reply from the server, check the connection and try again");
    else setError(ack.ok ? null : "action rejected (check passcode)");
  }, [pin, passcode]);

  return {
    pin, snapshot, error,
    createGame,
    start: action("admin:start"),
    reveal: action("admin:reveal"),
    leaderboard: action("admin:leaderboard"),
    next: action("admin:next"),
    end: action("admin:end"),
    newGame: forgetGame,
  };
}
