import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, act } from "@testing-library/react";
import ReactionBar from "../components/ReactionBar";
import { REACTIONS, REACTION_COOLDOWN_MS } from "../lib/reactions";

describe("ReactionBar", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  function clickReaction(index: number) {
    const button = screen.getByRole("button", { name: REACTIONS[index].label });
    act(() => { button.click(); });
    return button;
  }

  it("renders one accessibly-labelled button per reaction", () => {
    render(<ReactionBar onReact={vi.fn()} />);
    for (const { label } of REACTIONS) {
      expect(screen.getByRole("button", { name: label })).toBeInTheDocument();
    }
  });

  it("puts the buttons in a horizontally scrollable row", () => {
    const { container } = render(<ReactionBar onReact={vi.fn()} />);

    const scroller = container.querySelector("[data-reaction-scroller]");
    expect(scroller).not.toBeNull();
    expect(scroller!.className).toContain("overflow-x-auto");
  });

  it("keeps every button in the scroller so none are clipped out of reach", () => {
    const { container } = render(<ReactionBar onReact={vi.fn()} />);

    const scroller = container.querySelector("[data-reaction-scroller]")!;
    expect(scroller.querySelectorAll("button")).toHaveLength(REACTIONS.length);
  });

  it("stops buttons shrinking, so the row overflows instead of squashing", () => {
    render(<ReactionBar onReact={vi.fn()} />);

    const button = screen.getByRole("button", { name: REACTIONS[0].label });
    expect(button.className).toContain("shrink-0");
  });

  it("reports the tapped emoji to onReact", () => {
    const onReact = vi.fn();
    render(<ReactionBar onReact={onReact} />);

    clickReaction(1);

    expect(onReact).toHaveBeenCalledWith(REACTIONS[1].emoji);
  });

  it("disables every button during the cooldown so a swallowed tap looks intentional", () => {
    render(<ReactionBar onReact={vi.fn()} />);

    clickReaction(0);

    for (const { label } of REACTIONS) {
      expect(screen.getByRole("button", { name: label })).toBeDisabled();
    }
  });

  it("swallows taps made during the cooldown", () => {
    const onReact = vi.fn();
    render(<ReactionBar onReact={onReact} />);

    clickReaction(0);
    clickReaction(2);

    expect(onReact).toHaveBeenCalledTimes(1);
  });

  it("re-arms once the cooldown elapses", () => {
    const onReact = vi.fn();
    render(<ReactionBar onReact={onReact} />);

    clickReaction(0);
    act(() => { vi.advanceTimersByTime(REACTION_COOLDOWN_MS); });

    expect(screen.getByRole("button", { name: REACTIONS[0].label })).toBeEnabled();
    clickReaction(0);
    expect(onReact).toHaveBeenCalledTimes(2);
  });
});
