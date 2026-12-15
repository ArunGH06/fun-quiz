import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, renderHook, screen, fireEvent, waitFor } from "@testing-library/react";
import Countdown from "../components/Countdown";
import PasscodeGate from "../admin/PasscodeGate";
import QuestionScreen from "../player/QuestionScreen";
import { adminPin } from "../lib/adminSession";
import { loadIdentity, saveIdentity } from "../lib/storage";
import { useAdminControl } from "../lib/useAdminControl";
import { useGame } from "../lib/useGame";
import { useHostGame } from "../lib/useHostGame";
import type { Snapshot } from "../lib/types";

// A stand-in for the socket.io client whose connection the tests control.
const fake = vi.hoisted(() => {
  const handlers = new Map<string, Set<(arg?: unknown) => void>>();
  return {
    connected: true,
    sent: [] as { event: string; payload: unknown }[],
    replies: {} as Record<string, unknown>, // a missing reply acts as a timeout
    handlers,
    on(event: string, cb: (arg?: unknown) => void) {
      if (!handlers.has(event)) handlers.set(event, new Set());
      handlers.get(event)!.add(cb);
    },
    off(event: string, cb: (arg?: unknown) => void) { handlers.get(event)?.delete(cb); },
    timeout() { return this; },
    emit(event: string, payload: unknown, ack: (err: Error | null, reply?: unknown) => void) {
      this.sent.push({ event, payload });
      if (event in this.replies) ack(null, this.replies[event]);
      else ack(new Error("timeout"));
    },
    receive(event: string, arg?: unknown) { handlers.get(event)?.forEach((cb) => cb(arg)); },
  };
});
vi.mock("socket.io-client", () => ({ io: () => fake }));

const sentCount = (event: string) => fake.sent.filter((s) => s.event === event).length;
const receive = (event: string, arg?: unknown) => act(async () => { fake.receive(event, arg); });
const lobby = (pin: string): Snapshot => ({ pin, quiz_title: "T", phase: "lobby", players: [] });

beforeEach(() => {
  fake.handlers.clear();
  fake.sent = [];
  fake.replies = {};
  localStorage.clear();
  sessionStorage.clear();
  window.history.replaceState({}, "", "/");
});

describe("player connection", () => {
  const me = { pin: "1234", playerId: "p1", rejoinToken: "tok" };

  it("rejoins every time the connection comes back", async () => {
    saveIdentity(me);
    fake.replies["player:rejoin"] = { ok: true };
    const { result } = renderHook(() => useGame());
    await waitFor(() => expect(result.current.joined).toBe(true));
    expect(sentCount("player:rejoin")).toBe(1);

    await receive("connect");
    expect(sentCount("player:rejoin")).toBe(2);
  });

  it("keeps the player's identity when the server doesn't reply", async () => {
    saveIdentity(me);
    renderHook(() => useGame());
    await act(async () => {});
    expect(loadIdentity()).toEqual(me);
  });

  it("returns to the join screen when the game no longer exists", async () => {
    saveIdentity(me);
    fake.replies["player:rejoin"] = { ok: true };
    const { result } = renderHook(() => useGame());
    await waitFor(() => expect(result.current.joined).toBe(true));

    fake.replies["player:rejoin"] = { ok: false };
    await receive("connect");
    expect(result.current.joined).toBe(false);
    expect(loadIdentity()).toBeNull();
  });

  it("follows a newly scanned game instead of rejoining the old one", async () => {
    saveIdentity(me);
    window.history.replaceState({}, "", "/?pin=9999");
    renderHook(() => useGame());
    await act(async () => {});
    expect(sentCount("player:rejoin")).toBe(0);
    expect(loadIdentity()).toBeNull();
  });

  it("forgets the game once it has ended", async () => {
    saveIdentity(me);
    renderHook(() => useGame());
    await receive("game:state", { pin: "1234", quiz_title: "T", phase: "ended" });
    expect(loadIdentity()).toBeNull();
  });
});

describe("answering", () => {
  const snapshot = {
    pin: "1", quiz_title: "T", phase: "question_active" as const, remaining_ms: 9000,
    question: {
      index: 0, total: 1, text: "Q?", time_limit_ms: 10000,
      options: ["a", "b", "c", "d"].map((text, index) => ({ index, text })),
    },
  };

  it("stays locked when the server recorded the answer", async () => {
    render(<QuestionScreen snapshot={snapshot} onAnswer={async () => true} />);
    await act(async () => { fireEvent.click(screen.getByLabelText("Option A: a")); });
    expect(screen.getByText(/Answer locked/)).toBeInTheDocument();
  });

  it("unlocks so the player can retry when the answer was lost", async () => {
    render(<QuestionScreen snapshot={snapshot} onAnswer={async () => false} />);
    await act(async () => { fireEvent.click(screen.getByLabelText("Option A: a")); });
    expect(screen.queryByText(/Answer locked/)).toBeNull();
    expect(screen.getByLabelText("Option A: a")).toBeEnabled();
  });
});

describe("host and admin connection", () => {
  it("host registers again on reconnect", async () => {
    renderHook(() => useHostGame("1234"));
    await receive("connect");
    expect(sentCount("host:register")).toBe(2);
  });

  it("admin picks the running game back up after a refresh", async () => {
    adminPin.set("1234");
    fake.replies["admin:register"] = { ok: true };
    const { result } = renderHook(() => useAdminControl("pw"));
    await receive("game:state", lobby("1234"));
    expect(result.current.pin).toBe("1234");
    expect(result.current.snapshot?.phase).toBe("lobby");
    await receive("connect");
    expect(sentCount("admin:register")).toBe(2);
  });

  it("admin goes back to the picker when the game is gone", async () => {
    adminPin.set("1234");
    fake.replies["admin:register"] = { ok: false, reason: "no_game" };
    const { result } = renderHook(() => useAdminControl("pw"));
    await waitFor(() => expect(result.current.pin).toBeNull());
    expect(adminPin.get()).toBeNull();
  });

  it("admin ignores updates from an earlier game", async () => {
    adminPin.set("1234");
    fake.replies["admin:register"] = { ok: true };
    const { result } = renderHook(() => useAdminControl("pw"));
    await receive("game:state", lobby("1234"));
    await receive("game:state", { pin: "5555", quiz_title: "Old", phase: "ended" });
    expect(result.current.snapshot?.pin).toBe("1234");
  });
});

describe("PasscodeGate", () => {
  afterEach(() => vi.unstubAllGlobals());

  async function enter(status: number, passcode: string) {
    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) =>
      new Response(status === 204 ? null : JSON.stringify({ detail: "bad passcode" }), { status }));
    vi.stubGlobal("fetch", fetchMock);
    const onUnlock = vi.fn();
    render(<PasscodeGate onUnlock={onUnlock} />);
    fireEvent.change(screen.getByPlaceholderText("Admin passcode"), { target: { value: passcode } });
    await act(async () => { fireEvent.click(screen.getByText("Unlock")); });
    return { fetchMock, onUnlock };
  }

  it("refuses a wrong passcode straight away", async () => {
    const { onUnlock } = await enter(403, "nope");
    expect(screen.getByRole("alert")).toHaveTextContent("Wrong passcode.");
    expect(onUnlock).not.toHaveBeenCalled();
  });

  it("unlocks with the right one, encoding it for the header", async () => {
    const { fetchMock, onUnlock } = await enter(204, "pä🎉");
    expect(onUnlock).toHaveBeenCalledWith("pä🎉");
    expect(fetchMock.mock.calls[0][1]?.headers).toMatchObject({
      "x-admin-passcode": encodeURIComponent("pä🎉"),
    });
  });
});

describe("Countdown", () => {
  afterEach(() => vi.useRealTimers());

  it("is right after the browser paused its timers", () => {
    vi.useFakeTimers();
    render(<Countdown totalMs={20000} initialRemainingMs={20000} />);
    vi.setSystemTime(Date.now() + 15000); // clock moved on, no ticks ran
    act(() => { vi.advanceTimersByTime(100); });
    expect(screen.getByText("5s")).toBeInTheDocument();
  });
});
