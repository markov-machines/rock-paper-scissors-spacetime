import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import GameRoom from "./GameRoom";
import HomePage from "./HomePage";
import { createInitialGame } from "../src/game/state";
import type { GameState } from "../src/game/types";

const push = vi.fn();
const mutation = vi.fn();
let queryValue: unknown = undefined;

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
}));

vi.mock("convex/react", () => ({
  useMutation: () => mutation,
  useQuery: () => queryValue,
  ConvexProvider: ({ children }: { children: ReactNode }) => children,
}));

const token = "guest-token";

const playerId = (seat: number) => `player-doc-${seat}` as never;
const gameId = "game-doc" as never;

const stateWithNames = (): GameState => {
  const state = createInitialGame({}, () => 0.1);
  return {
    ...state,
    players: state.players.map((player, index) => ({
      ...player,
      name: index === 0 ? "Ada" : "Lin",
    })),
  };
};

const activeView = (overrides: Record<string, unknown> = {}) => ({
  game: {
    _id: gameId,
    code: "ABC123",
    status: "active",
    phase: "staging",
    turn: 1,
    state: stateWithNames(),
    ...overrides,
  },
  players: [
    {
      _id: playerId(1),
      engineId: "p1",
      name: "Ada",
      readyToStart: true,
      color: "sage",
      seat: 1,
    },
    {
      _id: playerId(2),
      engineId: "p2",
      name: "Lin",
      readyToStart: true,
      color: "copper",
      seat: 2,
    },
  ],
  currentPlayer: {
    _id: playerId(1),
    engineId: "p1",
    name: "Ada",
    readyToStart: true,
    color: "sage",
    seat: 1,
  },
  orders: [],
  revealDelayMs: 5000,
});

beforeEach(() => {
  push.mockReset();
  mutation.mockReset();
  queryValue = undefined;
  window.localStorage.clear();
  window.localStorage.setItem("rpss.guestToken", token);
});

afterEach(cleanup);

describe("multiplayer entry flow", () => {
  it("creates a game, renders the share link, and navigates to the game code", async () => {
    mutation.mockResolvedValue({ code: "ABC123" });
    render(<HomePage />);

    fireEvent.change(screen.getByLabelText("Player name"), { target: { value: "Ada" } });
    fireEvent.click(screen.getByRole("button", { name: "Create New Game" }));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/game/ABC123"));
    expect(screen.getByText("http://localhost:3000/game/ABC123")).toBeInTheDocument();
  });

  it("joins an existing code from the entry screen", async () => {
    mutation.mockResolvedValue({ code: "ROOM42" });
    render(<HomePage />);

    fireEvent.change(screen.getByLabelText("Player name"), { target: { value: "Lin" } });
    fireEvent.change(screen.getByLabelText("Game code"), { target: { value: "room42" } });
    fireEvent.click(screen.getByRole("button", { name: "Enter Game Code" }));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/game/ROOM42"));
  });
});

describe("multiplayer game flow", () => {
  it("stages a polygon placement from the game board", async () => {
    queryValue = activeView();
    render(<GameRoom code="ABC123" />);

    await screen.findByRole("button", { name: /Tile 1,1/i });
    fireEvent.click(screen.getByRole("button", { name: /Tile 1,1/i }));
    fireEvent.click(screen.getByRole("button", { name: "Paper" }));
    fireEvent.change(screen.getByLabelText("Deferral"), { target: { value: "1" } });
    fireEvent.click(screen.getByRole("button", { name: "Stage Order" }));

    await waitFor(() =>
      expect(mutation).toHaveBeenCalledWith({
        gameId,
        guestToken: token,
        tileId: "1,1",
        object: "paper",
        deferral: 1,
      }),
    );
  });

  it("locks staging controls after the player completes the turn", async () => {
    queryValue = {
      ...activeView(),
      currentPlayer: { ...activeView().currentPlayer, completedTurn: 1 },
    };
    render(<GameRoom code="ABC123" />);

    const stagePanel = await screen.findByText("Stage Move");
    const panel = stagePanel.closest("section");
    expect(within(panel as HTMLElement).getByRole("button", { name: "Stage Order" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Turn Complete" })).toBeDisabled();
  });

  it("shows placement and automata reveal stages clearly", async () => {
    const state = stateWithNames();
    queryValue = activeView({
      phase: "placement",
      placementReveal: {
        turn: 1,
        resolvingOrders: [
          {
            id: "order-1",
            playerId: "p1",
            tileId: "1,1",
            object: "rock",
            declaredTurn: 1,
            resolveTurn: 1,
            cost: { numerator: 1, denominator: 1 },
          },
          {
            id: "order-2",
            playerId: "p2",
            tileId: "1,1",
            object: "scissors",
            declaredTurn: 1,
            resolveTurn: 1,
            cost: { numerator: 1, denominator: 1 },
          },
        ],
        events: [
          {
            id: "event",
            turn: 1,
            kind: "placement.applied",
            message: "Ada won 1,1 with Rock.",
          },
        ],
      },
      state,
    });
    const { rerender } = render(<GameRoom code="ABC123" />);

    expect(await screen.findByText("Placement Resolution")).toBeInTheDocument();
    expect(screen.getByText("Ada: Rock vs Lin: Scissors")).toBeInTheDocument();

    queryValue = activeView({
      phase: "automata",
      automataReveal: {
        turn: 1,
        events: [
          {
            id: "event-auto",
            turn: 1,
            kind: "automata.changed",
            message: "1,1 became Rock by automata for Ada.",
          },
        ],
      },
      state,
    });
    rerender(<GameRoom code="ABC123" />);

    expect(await screen.findByText("Automata Resolution")).toBeInTheDocument();
    expect(screen.getByText("1,1 became Rock by automata for Ada.")).toBeInTheDocument();
  });
});
