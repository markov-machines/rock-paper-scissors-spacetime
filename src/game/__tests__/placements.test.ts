import { describe, expect, it } from "vitest";
import { credit } from "../credits";
import { createInitialGame } from "../state";
import { resolvePlacements, validatePlacement } from "../placements";
import type { GameState, PlacementOrder, RpsObject } from "../types";

const order = (
  playerId: string,
  object: RpsObject,
  tileId = "1,1",
  resolveTurn = 1,
): PlacementOrder => ({
  id: `${playerId}-${object}`,
  playerId,
  tileId,
  object,
  declaredTurn: 1,
  resolveTurn,
  cost: credit(1),
});

describe("placements", () => {
  it("rejects duplicate same-player same-tile same-resolve-turn declarations", () => {
    const state = createInitialGame();
    const first = validatePlacement(state, [], {
      playerId: "p1",
      tileId: "0,0",
      object: "rock",
      deferral: 0,
    });
    expect(first.ok).toBe(true);
    if (!first.ok) {
      throw new Error(first.reason);
    }

    const second = validatePlacement(state, [first.order], {
      playerId: "p1",
      tileId: "0,0",
      object: "paper",
      deferral: 0,
    });
    expect(second.ok).toBe(false);
  });

  it("rejects declarations that exceed available credit", () => {
    const state = createInitialGame({ startingCredits: credit(1) });
    const first = validatePlacement(state, [], {
      playerId: "p1",
      tileId: "0,0",
      object: "rock",
      deferral: 0,
    });
    expect(first.ok).toBe(true);
    if (!first.ok) {
      throw new Error(first.reason);
    }

    const second = validatePlacement(state, [first.order], {
      playerId: "p1",
      tileId: "1,0",
      object: "paper",
      deferral: 0,
    });
    expect(second.ok).toBe(false);
  });

  it("leaves a tile unchanged when all resolving placements use the same object", () => {
    const state = createInitialGame();
    const result = resolvePlacements(state, [order("p1", "rock"), order("p2", "rock")]);
    expect(result.tiles["1,1"].owner).toBeNull();
    expect(result.tiles["1,1"].object).toBeNull();
  });

  it("resolves a two-object placement winner", () => {
    const state = createInitialGame();
    const result = resolvePlacements(state, [order("p1", "rock"), order("p2", "scissors")]);
    expect(result.tiles["1,1"].owner).toBe("p1");
    expect(result.tiles["1,1"].object).toBe("rock");
  });

  it("cancels rock, paper, and scissors together", () => {
    const state = createInitialGame({ playerCount: 3 });
    const result = resolvePlacements(state, [
      order("p1", "rock"),
      order("p2", "paper"),
      order("p3", "scissors"),
    ]);
    expect(result.tiles["1,1"].owner).toBeNull();
    expect(result.tiles["1,1"].object).toBeNull();
  });

  it("draws when multiple players tie on the winning object", () => {
    const state = createInitialGame({ playerCount: 3 });
    const result = resolvePlacements(state, [
      order("p1", "rock"),
      order("p2", "rock"),
      order("p3", "scissors"),
    ]);
    expect(result.tiles["1,1"].owner).toBeNull();
    expect(result.tiles["1,1"].object).toBeNull();
  });

  it("allows duplicate tile declarations with different resolve turns", () => {
    const state: GameState = createInitialGame();
    const first = validatePlacement(state, [], {
      playerId: "p1",
      tileId: "0,0",
      object: "rock",
      deferral: 1,
    });
    expect(first.ok).toBe(true);
    if (!first.ok) {
      throw new Error(first.reason);
    }

    const second = validatePlacement(state, [first.order], {
      playerId: "p1",
      tileId: "0,0",
      object: "paper",
      deferral: 2,
    });
    expect(second.ok).toBe(true);
  });
});
