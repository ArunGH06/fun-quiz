import { useCallback, useEffect, useState } from "react";
import { emitAck, onConnect, onError, onGameState } from "./socket";
import { clearIdentity, loadIdentity, saveIdentity } from "./storage";
import type { AvatarConfig, Snapshot } from "./types";

export function useGame() {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [joined, setJoined] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const offState = onGameState((s) => {
      setSnapshot(s);
      // Nothing left to come back to: let the next visit join a new game.
      if (s.phase === "ended") clearIdentity();
    });
    const offErr = onError((e) => setError(e.message));
    return () => { offState(); offErr(); };
  }, []);

  // Each connection is a stranger to the server until it identifies itself, so
  // this runs on every reconnect (locked phone, Wi-Fi drop), not just on load.
  useEffect(() => {
    // Scanning a new game's QR code means "join that one", not the old one.
    const scannedPin = new URLSearchParams(window.location.search).get("pin");
    const saved = loadIdentity();
    if (saved && scannedPin && scannedPin !== saved.pin) clearIdentity();

    return onConnect(async () => {
      const id = loadIdentity();
      if (!id) return;
      const ack = await emitAck<{ ok: boolean }>("player:rejoin", { pin: id.pin, rejoin_token: id.rejoinToken });
      if (!ack) return; // no reply: the next reconnect tries again
      if (ack.ok) {
        setJoined(true);
      } else {
        clearIdentity();
        setJoined(false);
        setSnapshot(null);
      }
    });
  }, []);

  const join = useCallback(async (pin: string, name: string, avatar_config: AvatarConfig) => {
    const ack = await emitAck<{ ok: boolean; player_id?: string; rejoin_token?: string }>(
      "player:join", { pin, name, avatar_config });
    if (ack?.ok && ack.player_id && ack.rejoin_token) {
      saveIdentity({ pin, playerId: ack.player_id, rejoinToken: ack.rejoin_token });
      setJoined(true);
      return true;
    }
    return false;
  }, []);

  /** Resolves to whether the server recorded the answer. */
  const answer = useCallback(async (option_index: number) => {
    const ack = await emitAck<{ accepted: boolean }>("player:answer", { option_index });
    return Boolean(ack?.accepted);
  }, []);

  // Fire-and-forget: the server silently drops reactions inside the cooldown,
  // which is not an error worth surfacing to the player.
  const react = useCallback(async (emoji: string) => {
    await emitAck("player:reaction", { emoji });
  }, []);

  return { snapshot, joined, join, answer, react, error };
}
