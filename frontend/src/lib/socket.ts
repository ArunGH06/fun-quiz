import { io, type Socket } from "socket.io-client";
import type { LiveReaction, Snapshot } from "./types";

let socket: Socket | null = null;

export function getSocket(): Socket {
  if (!socket) {
    socket = io({ path: "/socket.io", autoConnect: true });
  }
  return socket;
}

const ACK_TIMEOUT_MS = 5000;

/** Resolves to undefined if the server doesn't reply, e.g. the connection dropped. */
export function emitAck<T>(event: string, payload: unknown): Promise<T | undefined> {
  return new Promise((resolve) => {
    getSocket().timeout(ACK_TIMEOUT_MS).emit(event, payload, (err: Error | null, reply: T) => {
      resolve(err ? undefined : reply);
    });
  });
}

/** Runs `cb` now if already connected, and again on every (re)connection. */
export function onConnect(cb: () => void): () => void {
  const s = getSocket();
  s.on("connect", cb);
  if (s.connected) cb();
  return () => { s.off("connect", cb); };
}

export function onGameState(cb: (s: Snapshot) => void): () => void {
  const s = getSocket();
  s.on("game:state", cb);
  return () => s.off("game:state", cb);
}

/**
 * Reactions arrive on their own event, never inside `game:state` — a snapshot
 * broadcast would reset every client's countdown timer. Host screen only.
 */
export function onReaction(cb: (r: LiveReaction) => void): () => void {
  const s = getSocket();
  s.on("reaction:new", cb);
  return () => s.off("reaction:new", cb);
}

export function onError(cb: (e: { code: string; message: string }) => void): () => void {
  const s = getSocket();
  s.on("error", cb);
  return () => s.off("error", cb);
}
