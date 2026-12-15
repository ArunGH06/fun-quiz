import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import PlayerApp from "../player/PlayerApp";
import type { Snapshot } from "../lib/types";
import { useGame } from "../lib/useGame";
import { REACTIONS } from "../lib/reactions";

vi.mock("../lib/useGame", () => ({
  useGame: vi.fn(),
}));

const mockedUseGame = vi.mocked(useGame);

const avatar_config = { top: "bob" };

function renderWithSnapshot(snapshot: Snapshot | null, joined = true) {
  mockedUseGame.mockReturnValue({
    snapshot,
    joined,
    join: vi.fn(async () => true),
    answer: vi.fn(async () => true),
    react: vi.fn(async () => {}),
    error: null,
  });
  return render(
    <MemoryRouter>
      <PlayerApp />
    </MemoryRouter>
  );
}

describe("PlayerApp phase routing", () => {
  beforeEach(() => {
    mockedUseGame.mockReset();
  });

  it("renders JoinScreen when not joined", () => {
    renderWithSnapshot(null, false);
    expect(screen.getByPlaceholderText("Game PIN")).toBeInTheDocument();
  });

  it("renders a connecting state when joined but no snapshot yet", () => {
    renderWithSnapshot(null, true);
    expect(screen.getByText(/Connecting/i)).toBeInTheDocument();
  });

  it("renders LobbyScreen for lobby phase", () => {
    renderWithSnapshot({
      pin: "1234", quiz_title: "Quiz", phase: "lobby",
      players: [{ name: "Ann", avatar_config }],
    });
    expect(screen.getByText(/waiting for the quiz master/i)).toBeInTheDocument();
  });

  it("renders QuestionScreen for question_active phase", () => {
    renderWithSnapshot({
      pin: "1234", quiz_title: "Quiz", phase: "question_active",
      question: { index: 0, total: 3, text: "What is 2+2?", time_limit_ms: 20000, options: [
        { index: 0, text: "3" }, { index: 1, text: "4" }, { index: 2, text: "5" }, { index: 3, text: "6" },
      ] },
      remaining_ms: 15000,
    });
    expect(screen.getByText("What is 2+2?")).toBeInTheDocument();
  });

  it("renders RevealScreen for question_reveal phase", () => {
    renderWithSnapshot({
      pin: "1234", quiz_title: "Quiz", phase: "question_reveal",
      question_index: 0, correct_option_index: 1, distribution: [1, 3, 0, 2],
      you: { correct: true, points_awarded: 900, total_score: 900, rank: 1 },
    });
    expect(screen.getByText(/Correct! \+900/i)).toBeInTheDocument();
  });

  it("renders RankScreen for leaderboard phase", () => {
    renderWithSnapshot({
      pin: "1234", quiz_title: "Quiz", phase: "leaderboard",
      leaderboard: [{ rank: 1, player_id: "p1", name: "Ann", avatar_config, total_score: 900, streak: 1 }],
      you: { rank: 1 },
    });
    expect(screen.getByText(/You're #1/i)).toBeInTheDocument();
  });

  it("renders FinalScreen for final_podium phase", () => {
    renderWithSnapshot({
      pin: "1234", quiz_title: "Quiz", phase: "final_podium",
      leaderboard: [{ rank: 1, player_id: "p1", name: "Ann", avatar_config, total_score: 900, streak: 1 }],
      podium: [{ rank: 1, player_id: "p1", name: "Ann", avatar_config, total_score: 900, streak: 1 }],
      you: { rank: 1 },
    });
    expect(screen.getByText(/final results/i)).toBeInTheDocument();
  });

  it("renders a thanks message for ended phase", () => {
    renderWithSnapshot({ pin: "1234", quiz_title: "Quiz", phase: "ended" });
    expect(screen.getByText(/Thanks for playing/i)).toBeInTheDocument();
  });
});

describe("PlayerApp reaction bar", () => {
  beforeEach(() => {
    mockedUseGame.mockReset();
  });

  const lobby: Snapshot = {
    pin: "1234", quiz_title: "Quiz", phase: "lobby",
    players: [{ name: "Ann", avatar_config }],
  };

  it("is not shown before joining", () => {
    renderWithSnapshot(null, false);
    expect(screen.queryByRole("button", { name: REACTIONS[0].label })).not.toBeInTheDocument();
  });

  it("is shown once joined so players can react in any live phase", () => {
    renderWithSnapshot(lobby);
    for (const { label } of REACTIONS) {
      expect(screen.getByRole("button", { name: label })).toBeInTheDocument();
    }
  });

  it("is shown during an active question", () => {
    renderWithSnapshot({
      pin: "1234", quiz_title: "Quiz", phase: "question_active",
      question: { index: 0, total: 1, text: "Q?", time_limit_ms: 20000, options: [
        { index: 0, text: "a" }, { index: 1, text: "b" }, { index: 2, text: "c" }, { index: 3, text: "d" },
      ] },
      remaining_ms: 15000,
    });
    expect(screen.getByRole("button", { name: REACTIONS[0].label })).toBeInTheDocument();
  });

  it("is hidden once the game has ended", () => {
    renderWithSnapshot({ pin: "1234", quiz_title: "Quiz", phase: "ended" });
    expect(screen.queryByRole("button", { name: REACTIONS[0].label })).not.toBeInTheDocument();
  });

  it("sends the tapped emoji through the game hook", () => {
    const react = vi.fn();
    mockedUseGame.mockReturnValue({
      snapshot: lobby, joined: true,
      join: vi.fn(async () => true), answer: vi.fn(async () => true), react,
      error: null,
    });
    render(<MemoryRouter><PlayerApp /></MemoryRouter>);

    screen.getByRole("button", { name: REACTIONS[1].label }).click();

    expect(react).toHaveBeenCalledWith(REACTIONS[1].emoji);
  });
});
