import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, act } from "@testing-library/react";
import { renderHook } from "@testing-library/react";
import ReactionOverlay from "../components/ReactionOverlay";
import { useReactionFeed } from "../lib/useReactionFeed";
import { MAX_VISIBLE_REACTIONS, REACTIONS, REACTION_TTL_MS } from "../lib/reactions";
import type { ActiveReaction, LiveReaction } from "../lib/types";

// The feed subscribes through this seam, so the test can push server events
// without standing up a socket.
const listeners: ((r: LiveReaction) => void)[] = [];
vi.mock("../lib/socket", () => ({
  onReaction: (cb: (r: LiveReaction) => void) => {
    listeners.push(cb);
    return () => {
      const i = listeners.indexOf(cb);
      if (i >= 0) listeners.splice(i, 1);
    };
  },
}));

function emit(over: Partial<LiveReaction> = {}) {
  const payload: LiveReaction = {
    player_id: "p1", name: "Ann", avatar_config: { top: "bob" },
    emoji: REACTIONS[0].emoji, ...over,
  };
  act(() => { listeners.forEach((cb) => cb(payload)); });
}

describe("useReactionFeed", () => {
  beforeEach(() => {
    listeners.length = 0;
    vi.useFakeTimers();
  });
  afterEach(() => vi.useRealTimers());

  it("surfaces an incoming reaction", () => {
    const { result } = renderHook(() => useReactionFeed());

    emit({ name: "Ben", emoji: REACTIONS[2].emoji });

    expect(result.current).toHaveLength(1);
    expect(result.current[0].name).toBe("Ben");
    expect(result.current[0].emoji).toBe(REACTIONS[2].emoji);
  });

  it("gives repeat reactions from one player distinct keys", () => {
    const { result } = renderHook(() => useReactionFeed());

    emit();
    emit();

    expect(result.current).toHaveLength(2);
    expect(result.current[0].key).not.toBe(result.current[1].key);
  });

  it("drops a reaction once its lifetime elapses", () => {
    const { result } = renderHook(() => useReactionFeed());

    emit();
    expect(result.current).toHaveLength(1);
    act(() => { vi.advanceTimersByTime(REACTION_TTL_MS); });

    expect(result.current).toHaveLength(0);
  });

  it("expires reactions independently, oldest first", () => {
    const { result } = renderHook(() => useReactionFeed());

    emit({ name: "First" });
    act(() => { vi.advanceTimersByTime(REACTION_TTL_MS / 2); });
    emit({ name: "Second" });
    act(() => { vi.advanceTimersByTime(REACTION_TTL_MS / 2); });

    expect(result.current.map((r) => r.name)).toEqual(["Second"]);
  });

  it("caps concurrent reactions, discarding the oldest", () => {
    const { result } = renderHook(() => useReactionFeed());

    for (let i = 0; i < MAX_VISIBLE_REACTIONS + 3; i++) emit({ name: `P${i}` });

    expect(result.current).toHaveLength(MAX_VISIBLE_REACTIONS);
    expect(result.current[0].name).toBe("P3"); // P0..P2 pushed out
  });

  it("assigns each reaction a horizontal position inside the viewport", () => {
    const { result } = renderHook(() => useReactionFeed());

    emit();

    expect(result.current[0].xPct).toBeGreaterThanOrEqual(0);
    expect(result.current[0].xPct).toBeLessThanOrEqual(100);
  });
});

describe("ReactionOverlay", () => {
  const items: ActiveReaction[] = [
    { key: "a", player_id: "p1", name: "Ann", avatar_config: { top: "bob" }, emoji: REACTIONS[0].emoji, xPct: 20 },
    { key: "b", player_id: "p2", name: "Ben", avatar_config: { top: "bob" }, emoji: REACTIONS[1].emoji, xPct: 70 },
  ];

  it("shows the name and emoji for each live reaction", () => {
    render(<ReactionOverlay reactions={items} />);

    expect(screen.getByText("Ann")).toBeInTheDocument();
    expect(screen.getByText("Ben")).toBeInTheDocument();
    expect(screen.getByText(REACTIONS[0].emoji)).toBeInTheDocument();
    expect(screen.getByText(REACTIONS[1].emoji)).toBeInTheDocument();
  });

  it("never intercepts clicks meant for the host UI underneath", () => {
    const { container } = render(<ReactionOverlay reactions={items} />);

    const root = container.firstElementChild as HTMLElement;
    expect(root.className).toContain("pointer-events-none");
  });

  it("renders nothing when there are no reactions", () => {
    const { container } = render(<ReactionOverlay reactions={[]} />);
    expect(container.querySelector("[data-reaction]")).toBeNull();
  });
});
