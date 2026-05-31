import { describe, expect, it } from "vitest";
import { createInitialGame } from "../state";
import { resolveAutomata } from "../automata";
import type { GameState, RpsObject } from "../types";

const occupy = (
  state: GameState,
  tileId: string,
  owner: string,
  object: RpsObject,
): GameState => ({
  ...state,
  tiles: {
    ...state.tiles,
    [tileId]: {
      ...state.tiles[tileId],
      owner,
      object,
    },
  },
});

describe("automata", () => {
  it("changes object and ownership from one conquering neighbor", () => {
    let state = createInitialGame();
    state = occupy(state, "1,1", "p1", "rock");
    state = occupy(state, "1,0", "p2", "paper");

    const result = resolveAutomata(state);
    expect(result.tiles["1,1"].owner).toBe("p2");
    expect(result.tiles["1,1"].object).toBe("paper");
  });

  it("changes ownership when conquering neighbors have majority", () => {
    let state = createInitialGame();
    state = occupy(state, "1,1", "p1", "rock");
    state = occupy(state, "1,0", "p2", "paper");
    state = occupy(state, "0,1", "p2", "paper");

    const result = resolveAutomata(state);
    expect(result.tiles["1,1"].owner).toBe("p2");
    expect(result.tiles["1,1"].object).toBe("paper");
  });

  it("preserves ownership when conquering neighbor ownership is tied", () => {
    let state = createInitialGame();
    state = occupy(state, "1,1", "p1", "rock");
    state = occupy(state, "1,0", "p1", "paper");
    state = occupy(state, "0,1", "p2", "paper");

    const result = resolveAutomata(state);
    expect(result.tiles["1,1"].owner).toBe("p1");
    expect(result.tiles["1,1"].object).toBe("paper");
  });

  it("ignores neutral empty tiles during automata", () => {
    let state = createInitialGame();
    state = occupy(state, "1,1", "p1", "rock");
    state = occupy(state, "1,0", "p2", "scissors");

    const result = resolveAutomata(state);
    expect(result.tiles["1,1"].owner).toBe("p1");
    expect(result.tiles["1,1"].object).toBe("rock");
  });
});
